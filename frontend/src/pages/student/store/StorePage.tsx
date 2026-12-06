import { Clock, Coins, PackageOpen, ShoppingBag } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isBackendError } from '../../../api/errors';
import { getStudentStore, purchaseStoreItem, setStoreItemWorn } from '../../../api/store';
import { DataLoadState } from '../../../components/feedback/DataLoadState';
import { useRemoteData } from '../../../hooks/useRemoteData';
import { appLanguage } from '../../../i18n/language';
import { Button, ConfirmDialog, EmptyState, StatusPill, Tabs, tabPanelProps, useToast } from '../../../studymatch-ui';
import type { OwnedItem, StoreOffer, WornItems } from '../../../types/store';
import { CoinBalanceCard, MissionList } from '../missions/MissionPanels';
import { StoreItemCard } from './StoreItemCard';
import { itemName } from '../../../studymatch-ui/cosmetics/catalogue';
import './store.css';

type StoreTab = 'today' | 'inventory' | 'missions';
type StoreData = Awaited<ReturnType<typeof getStudentStore>>;

export function StorePage({ onWearingChanged }: { onWearingChanged?: (wearing: WornItems) => void }) {
  const { t } = useTranslation();
  const { data, error, retry } = useRemoteData('student-store', getStudentStore);
  const [tab, setTab] = useState<StoreTab>('today');

  if (data) return <StoreView initial={data} refresh={retry} tab={tab} onTabChange={setTab} onWearingChanged={onWearingChanged} />;
  return (
    <div className="role-page">
      <header><h1 className="sm-h2">{t('nav.store')}</h1></header>
      <DataLoadState error={error} retry={retry} />
    </div>
  );
}

function StoreView({ initial, refresh, tab, onTabChange, onWearingChanged }: {
  initial: StoreData;
  refresh: () => void;
  tab: StoreTab;
  onTabChange: (tab: StoreTab) => void;
  onWearingChanged?: (wearing: WornItems) => void;
}) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [store, setStore] = useState(initial);
  const [selected, setSelected] = useState<StoreOffer>();
  const [pending, setPending] = useState<number>();
  const mutation = useRef(false);
  const [refreshDue, setRefreshDue] = useState(false);
  const locale = appLanguage(i18n.resolvedLanguage)?.locale;
  const numbers = new Intl.NumberFormat(locale);
  const time = new Intl.DateTimeFormat(locale, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    timeZone: 'Europe/Lisbon', timeZoneName: 'short',
  });
  const price = (coins: number) => t('missions.reward', { coins: numbers.format(coins) });

  useEffect(() => {
    const now = Date.now();
    const resets = [store.changesAt, ...store.missions.map(mission => mission.resetsAt)]
      .flatMap(reset => reset === null ? [] : [Date.parse(reset)]).filter(reset => reset > now);
    if (resets.length === 0) return;
    const timer = window.setTimeout(() => setRefreshDue(true), Math.min(...resets) - now);
    return () => window.clearTimeout(timer);
  }, [store.changesAt, store.missions]);

  useEffect(() => {
    if (refreshDue && pending === undefined && !selected) refresh();
  }, [refreshDue, pending, selected, refresh]);

  async function buy(item: StoreOffer) {
    if (mutation.current) return;
    mutation.current = true;
    setPending(item.id);
    try {
      const result = await purchaseStoreItem(item.id);
      setStore(current => ({
        ...current,
        balance: result.balance,
        items: current.items.map(offer => offer.id === item.id ? { ...offer, owned: true } : offer),
        inventory: [result.item, ...current.inventory.filter(owned => owned.id !== result.item.id)],
      }));
      toast.success(t('store.purchased', { item: itemName(result.item.code, t) }));
    } catch (error) {
      if (isBackendError(error) && (error.code === 'ITEM_NOT_IN_STORE' || error.code === 'ITEM_ALREADY_OWNED')) {
        setRefreshDue(true);
      }
      throw error;
    } finally {
      mutation.current = false;
      setPending(undefined);
    }
  }

  async function toggleWorn(item: OwnedItem) {
    if (mutation.current) return;
    mutation.current = true;
    setPending(item.id);
    try {
      const worn = await setStoreItemWorn(item.id, !item.worn);
      onWearingChanged?.(worn);
      setStore(current => ({
        ...current,
        inventory: current.inventory.map(owned => ({ ...owned, worn: worn[owned.kind] === owned.code })),
      }));
    } catch (error) {
      toast.danger(isBackendError(error) ? t(`errors.${error.code}`, error.params ?? {}) : t('common.unexpectedError'));
    } finally {
      mutation.current = false;
      setPending(undefined);
    }
  }

  return (
    <div className="role-page store-page">
      <header className="store-page__header">
        <h1 className="sm-h2">{t('nav.store')}</h1>
        <CoinBalanceCard balance={store.balance} />
      </header>
      <Tabs idBase="student-store" label={t('nav.store')} value={tab} onValueChange={onTabChange} tabs={[
        { value: 'today', label: t('store.today') },
        { value: 'inventory', label: t('store.inventory') },
        { value: 'missions', label: t('nav.missions') },
      ]} />
      <div className="store-page__panel" {...tabPanelProps('student-store', tab)}>
        {tab === 'today' && (
          <>
            <p className="store-page__rotation"><Clock size={16} aria-hidden />
              <time dateTime={store.changesAt}>{t('store.changesAt', { time: time.format(new Date(store.changesAt)) })}</time>
            </p>
            {store.items.length === 0 ? <EmptyState icon={ShoppingBag} title={t('store.empty')} /> : (
              <div className="store-page__grid">
                {store.items.map(item => (
                  <StoreItemCard item={item} key={item.id}>
                    <span className="store-item__price"><Coins size={16} aria-hidden />{price(item.price)}</span>
                    {item.owned ? <StatusPill>{t('store.owned')}</StatusPill> : (
                      <Button size="sm" onClick={() => setSelected(item)} disabled={pending !== undefined || store.balance < item.price}>
                        {t('store.buy')}
                      </Button>
                    )}
                  </StoreItemCard>
                ))}
              </div>
            )}
          </>
        )}
        {tab === 'inventory' && (store.inventory.length ? (
          <div className="store-page__grid">
            {store.inventory.map(item => (
              <StoreItemCard item={item} key={item.id}>
                {item.worn && <StatusPill tone="success">{t('store.worn')}</StatusPill>}
                {item.kind !== 'STICKER' && (
                  <Button size="sm" variant="secondary" loading={pending === item.id} disabled={pending !== undefined}
                    onClick={() => { void toggleWorn(item); }}>
                    {t(item.worn ? 'store.takeOff' : 'store.wear')}
                  </Button>
                )}
              </StoreItemCard>
            ))}
          </div>
        ) : <EmptyState icon={PackageOpen} title={t('store.inventoryEmpty')} />)}
        {tab === 'missions' && <MissionList missions={store.missions} />}
      </div>
      {selected && (
        <ConfirmDialog open onClose={() => setSelected(undefined)} onConfirm={() => buy(selected)}
          title={t('store.confirmTitle')} description={t('store.confirmBody', { item: itemName(selected.code, t), price: price(selected.price) })}
          confirmLabel={t('store.confirmPurchase')} icon={ShoppingBag} />
      )}
    </div>
  );
}
