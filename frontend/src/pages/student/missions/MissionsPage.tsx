import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { getMyMissions } from '../../../api/missions';
import { DataLoadState } from '../../../components/feedback/DataLoadState';
import { useRemoteData } from '../../../hooks/useRemoteData';
import { CoinBalanceCard, MissionList } from './MissionPanels';

export function MissionsPage() {
  const { t } = useTranslation();
  const { data, error, retry } = useRemoteData('my-missions', getMyMissions);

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
        {data && <CoinBalanceCard balance={data.balance} />}
      </header>
      {data ? <MissionList missions={data.missions} /> : <DataLoadState error={error} retry={retry} />}
    </div>
  );
}
