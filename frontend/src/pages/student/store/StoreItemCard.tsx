import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '../../../studymatch-ui';
import type { StoreItem } from '../../../types/store';
import { itemName } from '../../../studymatch-ui/cosmetics/catalogue';
import { StoreItemPreview } from './StoreItemPreview';

export function StoreItemCard({ item, children }: { item: StoreItem; children: ReactNode }) {
  const { t } = useTranslation();
  const id = useId();
  const name = itemName(item.code, t);
  return (
    <Card as="article" padding="none" outline className="store-item" aria-labelledby={id}>
      <StoreItemPreview item={item} name={name} />
      <div className="store-item__details">
        <div>
          <h3 id={id}>{name}</h3>
          <p className="sm-caption">{t(`store.kind.${item.kind}`)}</p>
        </div>
        <div className="store-item__actions">{children}</div>
      </div>
    </Card>
  );
}
