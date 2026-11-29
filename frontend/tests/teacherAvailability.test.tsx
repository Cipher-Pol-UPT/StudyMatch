import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { AvailabilityPage } from '../src/pages/teacher/availability/AvailabilityPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { UnavailableSlotData } from '../src/types/unavailability';

interface Sent { method: string; body: unknown }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

// answers the GET with what was saved, and the PUT with what the test says (by default, what was sent)
function backend(saved: UnavailableSlotData[], onPut?: (slots: UnavailableSlotData[]) => Response) {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (_input, init) => {
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    sent.push({ method, body });
    if (method === 'GET') return json(saved);
    return onPut ? onPut(body.slots) : json(body.slots);
  }));
  return sent;
}

function open() {
  render(<StudyMatchProvider><AvailabilityPage /></StudyMatchProvider>);
}
const slot = (name: string) => screen.findByRole('button', { name });

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('teacher availability', () => {
  it('shows what was saved, then marks and saves the whole week in order', async () => {
    const sent = backend([{ day: 'MONDAY', start: '08:00' }]);
    open();

    expect((await slot('Monday, 08:00 to 08:30')).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('0.5 hours a week marked as unavailable')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save availability' })).toBeNull();

    fireEvent.click(await slot('Wednesday, 19:30 to 20:00'));
    fireEvent.click(await slot('Monday, 08:30 to 09:00'));
    expect(screen.getByText('1.5 hours a week marked as unavailable')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save availability' }));

    expect(await screen.findByText('Availability saved.')).toBeTruthy();
    expect(sent.find(call => call.method === 'PUT')?.body).toEqual({ slots: [
      { day: 'MONDAY', start: '08:00' }, { day: 'MONDAY', start: '08:30' }, { day: 'WEDNESDAY', start: '19:30' },
    ] });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save availability' })).toBeNull());
  });

  it('Cancel puts back what was saved, and unmarking every slot clears them', async () => {
    const sent = backend([{ day: 'FRIDAY', start: '12:00' }]);
    open();

    fireEvent.click(await slot('Tuesday, 10:00 to 10:30'));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect((await slot('Tuesday, 10:00 to 10:30')).getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(await slot('Friday, 12:00 to 12:30'));
    expect(screen.getByText('Available all week')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save availability' }));
    await waitFor(() => expect(sent.find(call => call.method === 'PUT')?.body).toEqual({ slots: [] }));
  });

  it('works with the keyboard: one stop in the grid, arrows to move, Space to mark', async () => {
    backend([]);
    open();
    const first = await slot('Monday, 08:00 to 08:30');
    expect(first.tabIndex).toBe(0);
    first.focus();

    fireEvent.keyDown(first, { key: 'ArrowDown' });
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowRight' });
    const reached = document.activeElement as HTMLButtonElement;
    expect(reached.getAttribute('aria-label')).toBe('Tuesday, 08:30 to 09:00');
    expect(reached.tabIndex).toBe(0);
    expect(first.tabIndex).toBe(-1);

    fireEvent.click(reached);
    expect(reached.getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(reached, { key: 'End' });
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Tuesday, 19:30 to 20:00');
  });

  it("shows the backend's error in a banner and keeps the marks", async () => {
    backend([], () => json({ code: 'NO_CURRENT_ACADEMIC_YEAR' }, 409));
    open();
    fireEvent.click(await slot('Thursday, 14:00 to 14:30'));
    fireEvent.click(screen.getByRole('button', { name: 'Save availability' }));

    expect(await screen.findByText("There's no academic year yet. Staff has to start one first.")).toBeTruthy();
    expect((await slot('Thursday, 14:00 to 14:30')).getAttribute('aria-pressed')).toBe('true');
  });
  it('says the hours in pt with a comma, and only 1 is singular', async () => {
    await i18n.changeLanguage('pt');
    const monday = (...starts: string[]) => starts.map(start => ({ day: 'MONDAY' as const, start }));
    for (const [saved, text] of [
      [monday('08:00'), '0,5 horas por semana marcadas como indisponíveis'],
      [monday('08:00', '08:30'), '1 hora por semana marcada como indisponível'],
      [monday('08:00', '08:30', '09:00'), '1,5 horas por semana marcadas como indisponíveis'],
    ] as const) {
      backend([...saved]);
      open();
      expect(await screen.findByText(text)).toBeTruthy();
      cleanup();
    }
  });
});
