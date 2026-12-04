import { Clock, Coins, Target } from 'lucide-react';
import { useEffect, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { getMyMissions } from '../../../api/missions';
import { DataLoadState } from '../../../components/feedback/DataLoadState';
import { useRemoteData } from '../../../hooks/useRemoteData';
import { appLanguage } from '../../../i18n/language';
import { Card, EmptyState, IconTile, ProgressBar, StatusPill } from '../../../studymatch-ui';
import type { MissionCadence } from '../../../types/enums';
import type { MissionProgressData } from '../../../types/missions';
import './missions.css';

const DISPLAY_ORDER: MissionCadence[] = ['DAILY', 'WEEKLY', 'ONE_OFF'];

export function MissionsPage() {
  const { t, i18n } = useTranslation();
  const { data, error, retry } = useRemoteData('my-missions', getMyMissions);
  const locale = appLanguage(i18n.resolvedLanguage)?.locale;
  const numbers = new Intl.NumberFormat(locale);
  const resets = new Intl.DateTimeFormat(locale, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    timeZone: 'Europe/Lisbon', timeZoneName: 'short',
  });

  useEffect(() => {
    if (!data) return;
    const now = Date.now();
    const upcoming = data.missions
      .flatMap(mission => mission.resetsAt === null ? [] : [Date.parse(mission.resetsAt)])
      .filter(reset => reset > now);
    if (upcoming.length === 0) return;
    const timer = window.setTimeout(retry, Math.min(...upcoming) - now);
    return () => window.clearTimeout(timer);
  }, [data, retry]);

  return (
    <div className="role-page missions-page">
      <header className="missions-page__header">
        <h1 className="sm-h2">{t('nav.missions')}</h1>
        {data && (
          <Card className="missions-page__balance" outline>
            <IconTile icon={Coins} bg="var(--sm-tint-lemon)" color="var(--sm-lemon-ink)" size={44} shape="square" />
            <dl>
              <dt>{t('missions.balance')}</dt>
              <dd>{numbers.format(data.balance)}</dd>
            </dl>
          </Card>
        )}
      </header>
      {!data ? <DataLoadState error={error} retry={retry} /> : (
        <>
          {data.missions.length === 0 ? (
            <EmptyState icon={Target} title={t('missions.empty')} />
          ) : DISPLAY_ORDER.map(cadence => {
            const missions = data.missions.filter(mission => mission.cadence === cadence);
            return missions.length > 0 && (
              <section key={cadence} className="missions-page__group" aria-labelledby={`missions-${cadence}`}>
                <h2 id={`missions-${cadence}`}>{t(`missions.cadence.${cadence}`)}</h2>
                <div className="missions-page__grid">
                  {missions.map(mission => (
                    <MissionCard key={mission.mission} mission={mission} numbers={numbers} resets={resets} />
                  ))}
                </div>
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}

function MissionCard({ mission, numbers, resets }: {
  mission: MissionProgressData;
  numbers: Intl.NumberFormat;
  resets: Intl.DateTimeFormat;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const complete = mission.completedAt !== null;
  const title = t(`missions.catalogue.${mission.mission}.title`);
  const goal = numbers.format(mission.goal);

  return (
    <Card as="article" outline className="mission-card" aria-labelledby={titleId}>
      <div className="mission-card__heading">
        <h3 id={titleId}>{title}</h3>
        <StatusPill tone={complete ? 'success' : 'neutral'} size="sm">
          {t(complete ? 'missions.completed' : 'missions.incomplete')}
        </StatusPill>
      </div>
      <p className="sm-caption">{t(`missions.catalogue.${mission.mission}.goal`, { goal })}</p>
      <ProgressBar showLabel label={t('missions.progress')} tone={complete ? 'success' : 'brand'}
        value={mission.progress} max={mission.goal} valueText={t('missions.progressValue', {
          progress: numbers.format(mission.progress), goal,
        })} />
      <footer className="mission-card__footer">
        <span className="mission-card__reward">
          <Coins size={16} aria-hidden />
          {t('missions.reward', { coins: numbers.format(mission.coins) })}
        </span>
        {mission.resetsAt !== null && (
          <span>
            <Clock size={14} aria-hidden />
            <time dateTime={mission.resetsAt}>{t('missions.resetsAt', { time: resets.format(new Date(mission.resetsAt)) })}</time>
          </span>
        )}
      </footer>
    </Card>
  );
}
