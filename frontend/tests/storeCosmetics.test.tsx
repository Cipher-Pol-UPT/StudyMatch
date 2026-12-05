import { fireEvent, render, screen } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import i18n from '../src/i18n';
import { itemName, STORE_FRAME_ART } from '../src/studymatch-ui/cosmetics/catalogue';
import { StoreItemPreview } from '../src/pages/student/store/StoreItemPreview';
import { StudentPass, StudyMatchProvider } from '../src/studymatch-ui';
import { STICKER_PACKS } from '../src/studymatch-ui/stickers/catalog';
import { Sticker, StoreItemKind } from '../src/types/enums';
import type { StoreItem } from '../src/types/store';

const sql = readFileSync(resolve('../backend/src/main/resources/data.sql'), 'utf8');
const catalogue = sql.split('INSERT INTO store_item (code, kind, price, active)')[1].split('ON CONFLICT')[0];
const entries = [...catalogue.matchAll(/\('([A-Z_]+)', '([A-Z_]+)', (\d+), TRUE\)/g)];
const stickersByCode = new Map<string, Sticker[]>();
for (const [, code, sticker] of sql.matchAll(/\('(STICKER_[A-Z_]+)', '(STUDY_[A-Z_]+)'\)/g)) {
  stickersByCode.set(code, [...(stickersByCode.get(code) ?? []), sticker as Sticker]);
}

describe('the first store collection', () => {
  it('applies the equipped pass skin across the flip and restores the default when removed', () => {
    const pass = (skin?: string) => <StudyMatchProvider>
      <StudentPass name="Test Ana" number="50001" year={2} skin={skin} />
    </StudyMatchProvider>;
    const { container, rerender } = render(pass('PASS_FIELD_NOTES'));

    fireEvent.click(screen.getByRole('button', { name: /Test Ana/ }));
    expect(container.querySelectorAll('.sm-pass-scene[data-cosmetic="PASS_FIELD_NOTES"] .sm-pass')).toHaveLength(2);
    expect(container.querySelector('.sm-pass__pattern')).toBeNull();

    rerender(pass());
    expect(container.querySelector('.sm-pass-scene')?.hasAttribute('data-cosmetic')).toBe(false);
    expect(container.querySelector('.sm-pass__pattern')).toBeTruthy();
  });

  it('has priced, named items of every kind and a unique asset for every frame', () => {
    for (const kind of StoreItemKind) {
      expect(entries.filter(entry => entry[2] === kind).length).toBeGreaterThanOrEqual(3);
    }
    const frameFiles = entries.filter(entry => entry[2] === 'FRAME').map(entry => STORE_FRAME_ART[entry[1]]);
    const assets = readdirSync(resolve('public/profile-frames')).filter(file => file.endsWith('.png'));
    expect(frameFiles.sort()).toEqual(assets.sort());
    for (const [, code, , price] of entries) {
      expect(Number(price)).toBeGreaterThan(0);
      expect(i18n.exists(`store.items.${code}`, { lng: 'en' })).toBe(true);
    }
  });

  it('renders the actual artwork for every seeded item and keeps paid stickers out of free packs', () => {
    const freeStickers = STICKER_PACKS.flatMap(pack => pack.stickers);
    const selectors: Record<StoreItemKind, string> = {
      FRAME: '.store-cosmetic__frame img',
      PICTURE_EFFECT: '.store-cosmetic__picture',
      NAME_GRADIENT: '.store-cosmetic__name',
      STICKER: '.sm-sticker',
      PASS_SKIN: '.store-cosmetic__pass',
      TITLE: '.store-cosmetic__title',
      OPENING_EFFECT: '.store-cosmetic__opening',
    };
    for (const [id, [, code, kind]] of entries.entries()) {
      const item: StoreItem = { id, code, kind: kind as StoreItemKind, stickers: stickersByCode.get(code) ?? [] };
      const { container, unmount } = render(<StudyMatchProvider>
        <StoreItemPreview item={item} name={itemName(code, i18n.t.bind(i18n))} />
      </StudyMatchProvider>);
      const previews = container.querySelectorAll(selectors[item.kind]);
      expect(previews.length, code).toBeGreaterThan(0);
      if (item.kind === 'STICKER') {
        expect(previews).toHaveLength(item.stickers.length);
        for (const sticker of item.stickers) {
          expect(Sticker).toContain(sticker);
          expect(freeStickers).not.toContain(sticker);
        }
      }
      unmount();
    }
  });

  it('restarts an opening effect when the student replays its preview', async () => {
    await i18n.changeLanguage('en');
    const item: StoreItem = { id: 1, code: 'OPENING_CONFETTI', kind: 'OPENING_EFFECT', stickers: [] };
    const { container } = render(<StudyMatchProvider>
      <StoreItemPreview item={item} name="Confetti" />
    </StudyMatchProvider>);
    const animation = container.querySelector('.store-cosmetic__opening');
    fireEvent.click(screen.getByRole('button', { name: 'Replay Confetti preview' }));
    expect(container.querySelector('.store-cosmetic__opening')).not.toBe(animation);
  });
});
