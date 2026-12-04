import { ArrowDown, ArrowUp, RotateCcw } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { saveHomeLayout } from '../../api/homeLayout';
import { isBackendError } from '../../api/errors';
import { Banner, Button, Card, IconButton, Switch } from '../../studymatch-ui';
import type { HomeCard } from '../../types/enums';
import type { HomeCardData } from '../../types/homeLayout';
import { DEFAULT_LAYOUT, moveCard, sameLayout } from './homeLayout';

export interface HomeLayoutEditorProps {
  cards: HomeCardData[];
  // the home under the editor follows every change before it's saved
  onChange: (cards: HomeCardData[]) => void;
  onSaved: (cards: HomeCardData[]) => void;
  onCancel: () => void;
}

type Step = -1 | 1;

export function HomeLayoutEditor({ cards, onChange, onSaved, onCancel }: HomeLayoutEditorProps) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moved, setMoved] = useState<{ card: HomeCard; step: Step } | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const name = (card: HomeCard) => t(`home.layout.cards.${card}.name`);

  // the row moves in the page, so the focus goes back to its arrow, or to the other one at the end of the list
  useLayoutEffect(() => {
    if (!moved) return;
    const row = list.current?.querySelector(`[data-card="${moved.card}"]`);
    const pressed = row?.querySelector<HTMLButtonElement>(`[data-step="${moved.step}"]`);
    const other = row?.querySelector<HTMLButtonElement>(`[data-step="${-moved.step}"]`);
    (pressed?.disabled ? other : pressed)?.focus();
  }, [moved, cards]);

  function move(index: number, step: Step) {
    setMoved({ card: cards[index].card, step });
    onChange(moveCard(cards, index, step));
  }

  function show(card: HomeCard, visible: boolean) {
    onChange(cards.map(entry => entry.card === card ? { ...entry, visible } : entry));
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await saveHomeLayout(cards);
      onSaved(cards);
    } catch (failure) {
      setError(isBackendError(failure) ? t(`errors.${failure.code}`, failure.params ?? {}) : t('common.unexpectedError'));
      setSaving(false);
    }
  }

  const movedIndex = moved ? cards.findIndex(entry => entry.card === moved.card) : -1;

  return (
    <Card title={t('home.layout.title')} description={t('home.layout.body')} className="home-layout">
      {error && <Banner tone="danger">{error}</Banner>}
      <ol ref={list} className="home-layout__list">
        {cards.map((entry, index) => (
          <li key={entry.card} data-card={entry.card} data-hidden={!entry.visible}>
            <span className="home-layout__text">
              <b>{name(entry.card)}</b>
              <span>{t(`home.layout.cards.${entry.card}.description`)}</span>
            </span>
            <span className="home-layout__controls">
              <IconButton icon={ArrowUp} size="sm" variant="ghost" data-step={-1} disabled={index === 0}
                label={t('home.layout.moveUp', { card: name(entry.card) })} onClick={() => move(index, -1)} />
              <IconButton icon={ArrowDown} size="sm" variant="ghost" data-step={1} disabled={index === cards.length - 1}
                label={t('home.layout.moveDown', { card: name(entry.card) })} onClick={() => move(index, 1)} />
              <Switch size="sm" checked={entry.visible} label={t('home.layout.show', { card: name(entry.card) })}
                onCheckedChange={visible => show(entry.card, visible)} />
            </span>
          </li>
        ))}
      </ol>
      <p className="sm-visually-hidden" aria-live="polite">
        {moved && movedIndex >= 0 && t('home.layout.moved', { card: name(moved.card), position: movedIndex + 1, total: cards.length })}
      </p>
      <div className="home-layout__actions">
        <Button variant="ghost" size="sm" icon={RotateCcw} disabled={sameLayout(cards, DEFAULT_LAYOUT)}
          onClick={() => onChange(DEFAULT_LAYOUT)}>
          {t('home.layout.reset')}
        </Button>
        <span className="home-layout__save">
          <Button variant="secondary" size="sm" onClick={onCancel} disabled={saving}>{t('common.cancel')}</Button>
          <Button size="sm" onClick={save} loading={saving}>{t('common.save')}</Button>
        </span>
      </div>
    </Card>
  );
}
