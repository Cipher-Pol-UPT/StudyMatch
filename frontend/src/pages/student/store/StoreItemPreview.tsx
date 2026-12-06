import { Award, Frame, IdCard, RotateCcw, Sparkles, Star, Sticker, Type, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton, StickerArt, type IconComponent } from '../../../studymatch-ui';
import type { StoreItemKind } from '../../../types/enums';
import type { StoreItem } from '../../../types/store';
import { CosmeticName, OpeningEffect, PictureEffect } from '../../../studymatch-ui/cosmetics/Cosmetics';
import { frameUrl, NAME_GRADIENTS, OPENING_EFFECTS, PASS_SKINS, PICTURE_EFFECTS } from '../../../studymatch-ui/cosmetics/catalogue';
import './storeCosmetics.css';

const FALLBACK_ICON: Record<StoreItemKind, IconComponent> = {
  FRAME: Frame, PICTURE_EFFECT: Sparkles, NAME_GRADIENT: Type, STICKER: Sticker,
  PASS_SKIN: IdCard, TITLE: Award, OPENING_EFFECT: Star,
};

export function StoreItemPreview({ item, name }: { item: StoreItem; name: string }) {
  const { t } = useTranslation();
  const [run, setRun] = useState(0);
  const Icon = FALLBACK_ICON[item.kind];
  const frame = item.kind === 'FRAME' ? frameUrl(item.code) : undefined;
  const opening = item.kind === 'OPENING_EFFECT' && OPENING_EFFECTS.has(item.code);

  function art() {
    if (frame) return (
      <div className="store-cosmetic__frame">
        <SampleAvatar />
        <img src={frame} alt="" loading="lazy" decoding="async" />
      </div>
    );
    if (item.kind === 'PICTURE_EFFECT' && PICTURE_EFFECTS.has(item.code)) return (
      <div className="store-cosmetic__picture">
        <SampleAvatar />
        <PictureEffect code={item.code} />
      </div>
    );
    if (item.kind === 'NAME_GRADIENT' && NAME_GRADIENTS.has(item.code)) return (
      <div className="store-cosmetic__name"><CosmeticName name="StudyMatch" gradient={item.code} /></div>
    );
    if (item.kind === 'PASS_SKIN' && PASS_SKINS.has(item.code)) return (
      <div className="store-cosmetic__pass">
        <IdCard size={22} />
        <span>StudyMatch</span>
        <i />
      </div>
    );
    if (item.kind === 'TITLE') return (
      <div className="store-cosmetic__title"><strong>StudyMatch</strong><span>{name}</span></div>
    );
    if (opening) return (
      <div className="store-cosmetic__opening" key={run}>
        <SampleAvatar />
        <OpeningEffect code={item.code} preview />
      </div>
    );
    if (item.stickers.length) return item.stickers.map(sticker => (
      <StickerArt key={sticker} id={sticker} size={56} title="" />
    ));
    return <Icon size={34} strokeWidth={1.6} />;
  }

  return (
    <div className="store-item__preview" data-kind={item.kind} data-cosmetic={item.code}>
      <div className="store-cosmetic__stage" aria-hidden="true">{art()}</div>
      {opening && <IconButton className="store-cosmetic__replay" icon={RotateCcw} size="sm"
        label={t('store.replayPreview', { item: name })} onClick={() => setRun(value => value + 1)} />}
    </div>
  );
}

function SampleAvatar() {
  return <span className="store-cosmetic__avatar"><UserRound size={25} strokeWidth={1.6} /></span>;
}
