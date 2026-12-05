import { SlidersHorizontal } from 'lucide-react';
import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { getHomeLayout } from '../../api/homeLayout';
import { StickyNotes } from '../../components/notes/StickyNotes';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Button, Card, IconTile, StudentPass, useToast, type StudentProfile } from '../../studymatch-ui';
import type { CurrentUser } from '../../types/currentUser';
import type { HomeCard } from '../../types/enums';
import type { HomeCardData } from '../../types/homeLayout';
import { SECTIONS } from '../student/sections';
import { GettingStartedCard, NextAchievementCard, TutoringCard } from './HomeCards';
import { DEFAULT_LAYOUT, homeRows, withEveryCard } from './homeLayout';
import { HomeLayoutEditor } from './HomeLayoutEditor';
import './home.css';
import { StudentWeek } from './StudentWeek';

export interface HomePageProps {
  currentUser: CurrentUser;
  profile: StudentProfile | null;
  failed?: boolean;
}

export function HomePage({ currentUser, profile, failed }: HomePageProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const layout = useRemoteData('home-layout', getHomeLayout);
  const [saved, setSaved] = useState<HomeCardData[] | null>(null);
  // the layout being changed, shown on the home until it's saved or cancelled
  const [draft, setDraft] = useState<HomeCardData[] | null>(null);
  // opening the editor moves the focus into it, and closing it back to Customize home
  const focus = useRef<'editor' | 'customize' | null>(null);
  const customize = useRef<HTMLButtonElement>(null);
  const editor = useRef<HTMLDivElement>(null);

  // without the saved layout the home is the default one, the same as before anyone changed it
  // and a reply without a list of cards counts as no layout, it can't break the home
  const loaded = layout.data ? withEveryCard(Array.isArray(layout.data.cards) ? layout.data.cards : []) : null;
  const current = saved ?? loaded ?? (layout.error === undefined ? null : DEFAULT_LAYOUT);
  const shown = (draft ?? current ?? []).filter(entry => entry.visible).map(entry => entry.card);
  // the pass sits beside the greeting while it's the first card, as it always did
  const passInHead = shown[0] === 'STUDENT_PASS';
  const rows = homeRows(passInHead ? shown.slice(1) : shown);

  // in the same commit that shows the editor or the button again, before anything else can run
  useLayoutEffect(() => {
    const target = focus.current;
    focus.current = null;
    if (target) {
      (target === 'editor' ? editor : customize).current?.focus();
    }
  });

  function startEditing(cards: HomeCardData[]) {
    focus.current = 'editor';
    setDraft(cards);
  }

  function stopEditing() {
    focus.current = 'customize';
    setDraft(null);
  }

  function showSaved(cards: HomeCardData[]) {
    setSaved(cards);
    stopEditing();
    toast.success(t('home.layout.saved'));
  }

  function pass() {
    return profile?.personality ? (
      <StudentPass
        name={profile.name}
        number={profile.studentNumber}
        year={profile.curricularYear}
        programme={profile.programme}
        traits={profile.personality}
        skin={profile.wearing?.PASS_SKIN}
      />
    ) : null;
  }

  function smallCard(card: HomeCard, student: StudentProfile) {
    if (card === 'GETTING_STARTED') return <GettingStartedCard key={card} profile={student} />;
    if (card === 'NEXT_ACHIEVEMENT') return <NextAchievementCard key={card} profile={student} />;
    return <TutoringCard key={card} profile={student} />;
  }

  function wideCard(card: HomeCard): ReactNode {
    switch (card) {
      case 'STUDENT_PASS':
        return profile?.personality ? <div className="home__pass">{pass()}</div> : null;
      case 'QUICK_ACTIONS':
        return (
          <section aria-labelledby="home-actions">
            <h2 id="home-actions">{t('home.quickActions')}</h2>
            <div className="home__actions">
              {SECTIONS.filter((s) => s.ready).map((s) => (
                <Link key={s.key} to={s.path} className="home-action">
                  <Card>
                    <IconTile icon={s.icon} color={s.color} bg={s.bg} size={48} shape="square" />
                    <h3>{t(`nav.${s.key}`)}</h3>
                    <p>{t(`home.actions.${s.key}`)}</p>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        );
      case 'WEEK':
        return <StudentWeek />;
      case 'STICKY_NOTES':
        return <StickyNotes />;
      default:
        return null;
    }
  }

  return (
    <div className="home">
      <header className="home__head">
        <div>
          <h1>{t('home.greeting', { name: currentUser.name })}</h1>
          {profile && !profile.personality && (
            <p>{t('home.studentInfo', { programme: profile.programme, year: profile.curricularYear, number: profile.studentNumber })}</p>
          )}
          {failed && <p role="alert">{t('common.unexpectedError')}</p>}
          {!draft && (
            <Button ref={customize} variant="ghost" size="sm" icon={SlidersHorizontal} className="home__customize"
              disabled={current === null} onClick={() => current && startEditing(current)}>
              {t('home.layout.open')}
            </Button>
          )}
        </div>
        {passInHead && pass()}
      </header>

      {draft && (
        <div ref={editor} tabIndex={-1} className="home__editor" aria-label={t('home.layout.title')}>
          <HomeLayoutEditor cards={draft} onChange={setDraft} onSaved={showSaved} onCancel={stopEditing} />
        </div>
      )}

      {current !== null && shown.length === 0 && <p className="home__hint">{t('home.layout.empty')}</p>}

      {rows.map(row => row.kind === 'small'
        ? profile && <div key={row.cards.join()} className="home__cards">{row.cards.map(card => smallCard(card, profile))}</div>
        : <Fragment key={row.card}>{wideCard(row.card)}</Fragment>)}
    </div>
  );
}
