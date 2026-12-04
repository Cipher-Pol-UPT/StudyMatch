import { Award, Frame, IdCard, Sparkles, Star, Sticker, Type, UserRound } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, StickerArt, type IconComponent } from '../../../studymatch-ui';
import type { StoreItemKind } from '../../../types/enums';
import type { StoreItem } from '../../../types/store';
import { itemName } from './StoreItemCard.shared';

const PREVIEW_ICON: Record<StoreItemKind, IconComponent> = {
  FRAME: Frame, PICTURE_EFFECT: Sparkles, NAME_GRADIENT: Type, STICKER: Sticker,
  PASS_SKIN: IdCard, TITLE: Award, OPENING_EFFECT: Star,
};

export function StoreItemCard({ item, children }: { item: StoreItem; children: ReactNode }) {
  const { t } = useTranslation();
  const id = useId();
  const Icon = PREVIEW_ICON[item.kind];
  return (
    <Card as="article" padding="none" outline className="store-item" aria-labelledby={id}>
      <div className="store-item__preview" data-kind={item.kind} aria-hidden="true">
        {item.stickers.length > 0 ? item.stickers.slice(0, 3).map(sticker => (
          <StickerArt key={sticker} id={sticker} size={48} title="" />
        )) : (
          <div className="store-item__sample">
            {item.kind === 'FRAME' ? <UserRound size={32} /> : <Icon size={34} strokeWidth={1.6} />}
          </div>
        )}
      </div>
      <div className="store-item__details">
        <div>
          <h3 id={id}>{itemName(item.code)}</h3>
          <p className="sm-caption">{t(`store.kind.${item.kind}`)}</p>
        </div>
        <div className="store-item__actions">{children}</div>
      </div>
    </Card>
  );
}
