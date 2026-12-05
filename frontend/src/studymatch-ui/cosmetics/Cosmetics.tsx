import { Sparkles } from 'lucide-react';
import { prefersReducedMotion } from '../utils/shared';
import { NAME_GRADIENTS, OPENING_EFFECTS, PICTURE_EFFECTS } from './catalogue';
import './cosmetics.css';

export function CosmeticName({ name, gradient }: { name: string; gradient?: string }) {
  return gradient && NAME_GRADIENTS.has(gradient)
    ? <span className="sm-cosmetic-name" data-cosmetic={gradient}>{name}</span>
    : name;
}

export function PictureEffect({ code }: { code?: string }) {
  if (!code || !PICTURE_EFFECTS.has(code)) return null;
  return (
    <span className="sm-picture-effect" data-cosmetic={code} aria-hidden="true">
      {code === 'EFFECT_SPARKLES' && <Sparkles />}
      {code === 'EFFECT_PARTICLES' && <><i /><i /><i /><i /></>}
    </span>
  );
}

export function OpeningEffect({ code, preview = false }: { code?: string; preview?: boolean }) {
  if (!code || !OPENING_EFFECTS.has(code) || (!preview && prefersReducedMotion())) return null;
  return (
    <span className="sm-profile-opening" data-cosmetic={code} data-preview={preview ? '' : undefined} aria-hidden="true">
      {code !== 'OPENING_CURTAIN' && <><i /><i /><i /><i /><i /><i /></>}
    </span>
  );
}
