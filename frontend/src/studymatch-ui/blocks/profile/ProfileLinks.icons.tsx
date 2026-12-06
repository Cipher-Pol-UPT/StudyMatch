import { Gamepad2, Globe, Linkedin } from 'lucide-react';
import type { SVGProps } from 'react';
import {
  siDiscord, siFacebook, siGithub, siInstagram, siPlaystation, siReddit, siSpotify, siSteam, siTiktok, siTwitch, siX,
  siYoutube, type SimpleIcon,
} from 'simple-icons';
import type { ProfileLink } from '../../../types/enums';
import type { IconComponent } from '../../utils/shared';

type BrandIconProps = SVGProps<SVGSVGElement> & { size?: number | string };

// a simple-icons logo with lucide's props, so it fits wherever a lucide icon does
function brand(icon: SimpleIcon): IconComponent {
  return function BrandIcon({ size = 24, ...rest }: BrandIconProps) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" {...rest} stroke="none">
        <path d={icon.path} />
      </svg>
    );
  };
}

// simple-icons doesn't have LinkedIn or Xbox (both brands asked to be taken out), so those use lucide
const ICONS: Record<ProfileLink, IconComponent> = {
  INSTAGRAM: brand(siInstagram),
  X: brand(siX),
  LINKEDIN: Linkedin,
  GITHUB: brand(siGithub),
  DISCORD: brand(siDiscord),
  TIKTOK: brand(siTiktok),
  YOUTUBE: brand(siYoutube),
  TWITCH: brand(siTwitch),
  FACEBOOK: brand(siFacebook),
  REDDIT: brand(siReddit),
  STEAM: brand(siSteam),
  XBOX: Gamepad2,
  PLAYSTATION: brand(siPlaystation),
  WEBSITE: Globe,
  SPOTIFY: brand(siSpotify),
};

export function profileLinkIcon(link: ProfileLink): IconComponent {
  return ICONS[link];
}
