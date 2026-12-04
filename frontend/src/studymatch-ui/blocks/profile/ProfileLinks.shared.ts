import { ProfileLink } from '../../../types/enums';

export type ProfileLinks = Partial<Record<ProfileLink, string>>;

// where each username opens (#548). Discord, Xbox and PlayStation Network have no public profile page
const PAGES: Partial<Record<ProfileLink, (name: string) => string>> = {
  INSTAGRAM: name => `https://www.instagram.com/${name}/`,
  X: name => `https://x.com/${name}`,
  LINKEDIN: name => `https://www.linkedin.com/in/${name}`,
  GITHUB: name => `https://github.com/${name}`,
  TIKTOK: name => `https://www.tiktok.com/@${name}`,
  YOUTUBE: name => `https://www.youtube.com/@${name}`,
  TWITCH: name => `https://www.twitch.tv/${name}`,
  FACEBOOK: name => `https://www.facebook.com/${name}`,
  REDDIT: name => `https://www.reddit.com/user/${name}`,
  STEAM: name => `https://steamcommunity.com/id/${name}`,
};

// the ones shown as the name, with a button to copy it
export const COPIED_LINKS: readonly ProfileLink[] = ['DISCORD', 'XBOX', 'PLAYSTATION'];

// the links that sit in the profile header, in the platforms' order; Spotify gets its own player
export function headerLinks(links: ProfileLinks): ProfileLink[] {
  return ProfileLink.filter(link => link !== 'SPOTIFY' && links[link]);
}

// the page a link opens, or null when there's none. The backend only saves https websites, but an href that isn't one
// never gets rendered anyway
export function profileLinkUrl(link: ProfileLink, value: string): string | null {
  if (link === 'WEBSITE') {
    return isHttps(value) ? value : null;
  }
  const page = PAGES[link];
  return page ? page(encodeURIComponent(value)) : null;
}

// open.spotify.com/{kind}/{id} as Spotify's embedded player, null for anything else
export function spotifyEmbedUrl(value: string): string | null {
  const match = /^https:\/\/open\.spotify\.com\/(track|artist|album|playlist)\/([A-Za-z0-9]{22})$/.exec(value);
  return match ? `https://open.spotify.com/embed/${match[1]}/${match[2]}` : null;
}

function isHttps(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}
