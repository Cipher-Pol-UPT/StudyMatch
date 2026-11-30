import { ArrowDown, ArrowRight, BookOpen, CalendarDays, GraduationCap, Layers3, UsersRound, Zap } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Logo } from '../../studymatch-ui';
import { AttendancePreview, GradesPreview, GroupsPreview, RoomsPreview, WorkspacePreview } from './LandingPreviews';
import './landingPage.css';

const sections = ['groups', 'study-rooms', 'for-schools', 'updates'] as const;
const roles = ['students', 'tutors', 'teachers', 'staff'] as const;
const updates = [498, 499, 483, 496];
const highlights = [
  { key: 'balanced', icon: Layers3 },
  { key: 'roles', icon: UsersRound },
  { key: 'fast', icon: Zap },
] as const;

function LandingHeader({ home = false }: { home?: boolean }) {
  const { t } = useTranslation();
  return (
    <header className="landing-header">
      <div className="landing-wrap landing-header__inner">
        {home ? <a href="#top" className="landing-brand" aria-label="StudyMatch"><Logo size={28} inverted /></a>
          : <Link to="/" className="landing-brand" aria-label="StudyMatch"><Logo size={28} inverted /></Link>}
        {home && (
          <nav className="landing-nav" aria-label={t('landing.navigation')}>
            {sections.map(section => <a key={section} href={`#${section}`}>{t(`landing.nav.${section}`)}</a>)}
          </nav>
        )}
        <div className="landing-header__actions">
          <Link className="landing-button" to="/login">{t('landing.login')}</Link>
          {home && <Link className="landing-button landing-button--primary" to="/get-started">{t('landing.start')}</Link>}
        </div>
      </div>
    </header>
  );
}

export function LandingPage() {
  const { t } = useTranslation();
  useEffect(() => {
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView?.();
  }, []);
  const features = [
    { key: 'matching', preview: <GroupsPreview />, link: '#groups', reverse: false },
    { key: 'study-rooms', preview: <RoomsPreview />, link: '/get-started', reverse: true },
    { key: 'grades', preview: <GradesPreview />, link: '#students', reverse: false },
    { key: 'staff-tools', preview: <AttendancePreview />, link: '#staff', reverse: true },
  ];

  return (
    <div className="landing" id="top">
      <LandingHeader home />
      <main>
        <section className="landing-hero">
          <div className="landing-wrap">
            <a className="landing-announce" href="#updates">
              <span>{t('landing.new')}</span>{t('landing.announcement')} <ArrowRight size={14} aria-hidden />
            </a>
            <h1>{t('landing.hero.title')}</h1>
            <p>{t('landing.hero.body')}</p>
            <div className="landing-actions">
              <Link className="landing-button landing-button--primary" to="/get-started">{t('landing.start')}</Link>
              <a className="landing-button" href="#matching">{t('landing.hero.groups')} <ArrowDown size={16} aria-hidden /></a>
            </div>
            <WorkspacePreview />
          </div>
        </section>

        <div className="landing-wrap">
          <section className="landing-section" id="groups" aria-labelledby="landing-groups">
            <h2 id="landing-groups">{t('landing.groups.title')}</h2>
            <p className="landing-intro">{t('landing.groups.body')}</p>
            <div className="landing-highlights">
              {highlights.map(({ key, icon: Icon }) => (
                <article className="landing-panel landing-highlight" key={key}>
                  <div className={`landing-highlight__art landing-highlight__art--${key}`} aria-hidden="true">
                    <i /><Icon size={34} strokeWidth={1.4} /><i />
                  </div>
                  <h3>{t(`landing.highlights.${key}.title`)}</h3>
                  <p>{t(`landing.highlights.${key}.body`)}</p>
                </article>
              ))}
            </div>
          </section>

          {features.map(({ key, preview, link, reverse }) => (
            <section id={key} key={key} className={`landing-feature${reverse ? ' landing-feature--reverse' : ''}`}
              aria-labelledby={`landing-${key}`}>
              <div>
                <h2 id={`landing-${key}`}>{t(`landing.features.${key}.title`)}</h2>
                <p>{t(`landing.features.${key}.body`)}</p>
                {link.startsWith('#')
                  ? <a className="landing-inline" href={link}>{t(`landing.features.${key}.link`)} <ArrowRight size={16} aria-hidden /></a>
                  : <Link className="landing-inline" to={link}>{t(`landing.features.${key}.link`)} <ArrowRight size={16} aria-hidden /></Link>}
              </div>
              {preview}
            </section>
          ))}

          <section id="for-schools" className="landing-section" aria-labelledby="landing-schools">
            <h2 id="landing-schools">{t('landing.schools.title')}</h2>
            <p className="landing-intro">{t('landing.schools.body')}</p>
            <div className="landing-roles">
              {roles.map(role => (
                <article key={role} id={role}>
                  <h3>{t(`landing.roles.${role}.title`)}</h3>
                  <ul>{[1, 2, 3].map(item => <li key={item}>{t(`landing.roles.${role}.item${item}`)}</li>)}</ul>
                </article>
              ))}
            </div>
          </section>

          <section id="updates" className="landing-section" aria-labelledby="landing-updates">
            <h2 id="landing-updates">{t('landing.updates.title')}</h2>
            <div className="landing-updates">
              {updates.map(number => (
                <article key={number}>
                  <a href={`https://github.com/Cipher-Pol-UPT/StudyMatch/pull/${number}`}>#{number}</a>
                  <h3>{t(`landing.updates.${number}.title`)}</h3>
                  <p>{t(`landing.updates.${number}.body`)}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="landing-close">
            <h2>{t('landing.closing')}</h2>
            <div className="landing-actions">
              <Link className="landing-button landing-button--primary" to="/get-started">{t('landing.start')}</Link>
              <Link className="landing-button" to="/login">{t('landing.login')}</Link>
            </div>
          </section>
        </div>
      </main>
      <footer className="landing-footer">
        <div className="landing-wrap landing-footer__inner">
          <div><Logo size={26} inverted /><p>{t('landing.credit')}</p></div>
          <div><h3>{t('landing.product')}</h3>
            <a href="#groups">{t('landing.nav.groups')}</a><a href="#study-rooms">StudyRooms</a><a href="#grades">{t('landing.grades')}</a>
          </div>
          <div><h3>{t('landing.people')}</h3>
            {roles.map(role => <a key={role} href={`#${role}`}>{t(`landing.roles.${role}.title`)}</a>)}
          </div>
          <div><h3>{t('landing.help')}</h3><Link to="/login?contact">{t('support.link')}</Link></div>
        </div>
      </footer>
    </div>
  );
}

export function GetStartedPage() {
  const { t } = useTranslation();
  const steps = [
    { key: 'account', icon: GraduationCap },
    { key: 'login', icon: BookOpen },
    { key: 'workspace', icon: CalendarDays },
  ];
  return (
    <div className="landing">
      <LandingHeader />
      <main className="landing-wrap landing-start">
        <Link className="landing-inline" to="/">{t('landing.onboard.back')}</Link>
        <h1>{t('landing.onboard.title')}</h1>
        <p className="landing-intro">{t('landing.onboard.body')}</p>
        <ol className="landing-highlights">
          {steps.map(({ key, icon: Icon }) => (
            <li className="landing-panel landing-highlight" key={key}>
              <Icon size={28} aria-hidden />
              <h2>{t(`landing.onboard.${key}.title`)}</h2>
              <p>{t(`landing.onboard.${key}.body`)}</p>
            </li>
          ))}
        </ol>
        <div className="landing-actions">
          <Link className="landing-button landing-button--primary" to="/login">{t('landing.login')}</Link>
          <Link className="landing-button" to="/login?contact">{t('support.link')}</Link>
        </div>
      </main>
    </div>
  );
}
