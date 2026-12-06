import { Clock, Sticker as StickerIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getOwnedStoreItems } from '../../api/store';
import { useRemoteData } from '../../hooks/useRemoteData';
import { ANIMATED_STICKERS, ChatStickerPicker, orderedPacks, packInSeason, type ChatStickerPack } from '../../studymatch-ui';
import { Sticker, type Sticker as StickerId } from '../../types/enums';
import type { OwnedItem } from '../../types/store';
import { recentStickers } from './recentStickers';

const noInventory = async (): Promise<OwnedItem[]> => [];

export function ConversationStickerPicker({ anchor, student, onPick, onClose }: {
  anchor: HTMLElement;
  student: boolean;
  onPick: (id: StickerId) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const inventory = useRemoteData('chat-stickers', student ? getOwnedStoreItems : noInventory);
  const date = new Date();
  const season = packInSeason(date);
  const item = (id: StickerId) => ({ id, name: t(`stickers.${id}`), animated: ANIMATED_STICKERS.has(id) });
  const free = orderedPacks(date);
  const freeIds = new Set(free.flatMap(pack => pack.stickers));
  const owned = new Set(inventory.data?.filter(product => product.kind === 'STICKER')
    .flatMap(product => product.stickers).filter(id => Sticker.includes(id) && !freeIds.has(id)));
  const recent = recentStickers().filter(id => freeIds.has(id) || owned.has(id));
  const packs: ChatStickerPack[] = [
    ...(recent.length ? [{ id: 'recent', name: t('chats.stickerPacks.recent'), icon: <Clock size={20} aria-hidden />, stickers: recent.map(item) }] : []),
    ...(owned.size ? [{ id: 'owned', name: t('chats.stickerPacks.owned'), icon: <StickerIcon size={20} aria-hidden />, stickers: [...owned].map(item) }] : []),
    ...free.map(pack => ({ id: pack.id, name: t(`chats.stickerPacks.${pack.id}`), inSeason: pack.id === season, stickers: pack.stickers.map(item) })),
  ];

  return <ChatStickerPicker anchor={anchor} label={t('chats.pickSticker')} searchLabel={t('chats.searchStickers')}
    hint={t('chats.stickerKeys')} inSeasonLabel={t('chats.inSeason')} animatedLabel={t('chats.animated')}
    emptyLabel={query => t('chats.noStickers', { query })} packs={packs} onClose={onClose} onPick={onPick} />;
}
