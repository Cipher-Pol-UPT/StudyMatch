import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { StorePage } from '../src/pages/student/store/StorePage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { MissionProgressData } from '../src/types/missions';
import type { OwnedItem, StoreOffer } from '../src/types/store';

const neon: StoreOffer = { id: 1, code: 'FRAME_NEON', kind: 'FRAME', price: 120, stickers: [], owned: false };
const laurel: OwnedItem = {
  id: 2, code: 'FRAME_LAUREL', kind: 'FRAME', worn: true, boughtAt: '2026-09-04T10:00:00Z', stickers: [],
};
const pack: OwnedItem = {
  id: 3, code: 'STICKER_REVISION', kind: 'STICKER', worn: false, boughtAt: '2026-09-04T10:00:00Z', stickers: ['ON_IT'],
};
const notebook: MissionProgressData = {
  mission: 'BUILD_YOUR_NOTEBOOK', cadence: 'WEEKLY', goal: 3, progress: 2, coins: 100, completedAt: null, resetsAt: null,
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const getCard = (name: string) => within(screen.getByRole('article', { name }));
const select = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));

function open(onWearingChanged?: Parameters<typeof StorePage>[0]['onWearingChanged']) {
  render(<StudyMatchProvider><StorePage onWearingChanged={onWearingChanged} /></StudyMatchProvider>);
}

function backend({
  offers = [neon], inventory = [laurel, pack], balance = 200,
  changesAt = new Date(Date.now() + 3600000).toISOString(),
  mutate = () => json(null, 500),
}: {
  offers?: StoreOffer[];
  inventory?: OwnedItem[];
  balance?: number;
  changesAt?: string;
  mutate?: (path: string, method: string) => Response;
} = {}) {
  const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
    const path = String(url);
    if (init?.method !== 'GET') return mutate(path, init?.method ?? '');
    switch (path) {
      case '/api/store/': return json({ items: offers, changesAt });
      case '/api/students/me/items': return json(inventory);
      case '/api/students/me/coins': return json({ balance });
      case '/api/students/me/missions': return json([notebook]);
      default: return json(null, 404);
    }
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('student store', () => {
  it('shows today’s offers, previews, the next change, balance and mission progress', async () => {
    // Arrange
    const changesAt = new Date(Date.now() + 3600000).toISOString();
    backend({ changesAt, offers: [neon, { ...neon, id: 9, code: 'FRAME_ORBIT', price: 220 }] });

    // Act
    open();

    // Assert
    expect(await screen.findByText('200')).toBeTruthy();
    expect(getCard('Neon').getByText('120 coins')).toBeTruthy();
    expect(getCard('Neon').getByText('Profile frame')).toBeTruthy();
    expect(screen.getByText(/The store changes/).getAttribute('datetime')).toBe(changesAt);
    expect(getCard('Orbit').getByRole<HTMLButtonElement>('button', { name: 'Buy' }).disabled).toBe(true);
    select('Missions');
    expect(getCard('Build your notebook').getByText('2 / 3')).toBeTruthy();
    expect(getCard('Build your notebook').getByText('100 coins')).toBeTruthy();
    expect(screen.getByText('200')).toBeTruthy();
  });

  it('asks before buying and uses the returned balance and owned item', async () => {
    // Arrange
    const item = { id: neon.id, code: neon.code, kind: neon.kind, stickers: [], boughtAt: laurel.boughtAt, worn: false };
    const mutate = vi.fn(() => json({ item, balance: 95 }, 201));
    backend({ mutate });
    open();
    await screen.findByRole('article', { name: 'Neon' });

    // Act
    fireEvent.click(getCard('Neon').getByRole('button', { name: 'Buy' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Confirm purchase' }));
    expect(dialog.getByText('Buy Neon for 120 coins?')).toBeTruthy();
    expect(mutate).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(mutate).not.toHaveBeenCalled();
    fireEvent.click(getCard('Neon').getByRole('button', { name: 'Buy' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Confirm purchase' }));

    // Assert
    expect(await screen.findByText('95')).toBeTruthy();
    expect(mutate).toHaveBeenCalledExactlyOnceWith('/api/store/1/purchase', 'POST');
    expect(getCard('Neon').getByText('Owned')).toBeTruthy();
    select('My items');
    expect(getCard('Neon').getByRole('button', { name: 'Wear' })).toBeTruthy();
  });

  it('keeps the original balance and offer available when the purchase is rejected', async () => {
    // Arrange
    backend({ mutate: () => json({ code: 'NOT_ENOUGH_COINS', params: { balance: 95, price: 120 } }, 409) });
    open();
    await screen.findByRole('article', { name: 'Neon' });

    // Act
    fireEvent.click(getCard('Neon').getByRole('button', { name: 'Buy' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Confirm purchase' }));

    // Assert
    expect(await dialog.findByText('You need 120 coins and have 95.')).toBeTruthy();
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByText('200')).toBeTruthy();
    expect(getCard('Neon').queryByText('Owned')).toBeNull();
  });

  it('wears and removes items using the server’s worn map and never offers to wear stickers', async () => {
    // Arrange
    const bought: OwnedItem = { ...neon, boughtAt: laurel.boughtAt, worn: false };
    const mutate = vi.fn((_path: string, method: string) => json(method === 'PUT' ? { FRAME: neon.code } : {}));
    const onWearingChanged = vi.fn();
    backend({ inventory: [bought, laurel, pack], mutate });
    open(onWearingChanged);
    await screen.findByText('200');
    select('My items');

    // Act and assert
    expect(getCard('Revision').queryByRole('button')).toBeNull();
    fireEvent.click(getCard('Neon').getByRole('button', { name: 'Wear' }));
    expect(await getCard('Neon').findByText('Wearing')).toBeTruthy();
    expect(getCard('Laurel').getByRole('button', { name: 'Wear' })).toBeTruthy();
    fireEvent.click(getCard('Neon').getByRole('button', { name: 'Take off' }));
    expect(await getCard('Neon').findByRole('button', { name: 'Wear' })).toBeTruthy();
    expect(mutate.mock.calls).toEqual([
      ['/api/students/me/items/1/worn', 'PUT'], ['/api/students/me/items/1/worn', 'DELETE'],
    ]);
    expect(onWearingChanged.mock.calls).toEqual([[{ FRAME: neon.code }], [{}]]);
  });

  it('reloads offers when a purchase is rejected after the store changes', async () => {
    // Arrange
    const offers = [neon];
    backend({ offers, mutate: () => {
      offers.splice(0, 1, { ...neon, id: 9, code: 'FRAME_ORBIT' });
      return json({ code: 'ITEM_NOT_IN_STORE', params: { item: neon.id } }, 409);
    } });
    open();
    await screen.findByRole('article', { name: 'Neon' });

    // Act
    fireEvent.click(getCard('Neon').getByRole('button', { name: 'Buy' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Confirm purchase' }));
    await dialog.findByText("That item isn't in today's store.");
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));

    // Assert
    expect(await screen.findByRole('article', { name: 'Orbit' })).toBeTruthy();
    expect(screen.queryByRole('article', { name: 'Neon' })).toBeNull();
  });

  it('can retry loading and shows empty offers and inventory', async () => {
    // Arrange
    const fetchMock = backend({ offers: [], inventory: [] });
    fetchMock.mockImplementationOnce(async () => json(null, 503));

    // Act
    open();
    const retry = await screen.findByRole('button', { name: 'Try again' });
    fireEvent.click(retry);

    // Assert
    expect(await screen.findByText('No items in the store today')).toBeTruthy();
    select('My items');
    expect(screen.getByText('You don’t own any items yet')).toBeTruthy();
  });

  it('refreshes the catalogue at the server’s next change', async () => {
    // Arrange
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date('2026-09-04T22:59:59Z'));
    const offers = [neon];
    backend({ offers, changesAt: '2026-09-04T23:00:00Z' });
    open();
    await act(async () => {});
    expect(screen.getByRole('article', { name: 'Neon' })).toBeTruthy();

    // Act
    offers.splice(0, 1, { ...neon, id: 9, code: 'FRAME_ORBIT' });
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });

    // Assert
    expect(screen.getByRole('article', { name: 'Orbit' })).toBeTruthy();
    expect(screen.queryByRole('article', { name: 'Neon' })).toBeNull();
  });
});
