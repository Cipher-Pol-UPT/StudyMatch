import { Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import i18n from '../../../i18n';
import { useToast } from '../../components/overlay/useToast';
import { profileLinkIcon } from './ProfileLinks.icons';
import { COPIED_LINKS, headerLinks, profileLinkUrl, spotifyEmbedUrl, type ProfileLinks as Links } from './ProfileLinks.shared';

// an icon per link, opening the profile in a new tab; Discord, Xbox and PlayStation Network show the name and copy it
export function ProfileLinkList({ links }: { links: Links }) {
  useTranslation();
  const toast = useToast();
  const shown = headerLinks(links);
  if (shown.length === 0) {
    return null;
  }

  async function copy(platform: string, name: string) {
    try {
      await navigator.clipboard.writeText(name);
      toast.success(i18n.t('ui.profile_name_copied', { platform }));
    } catch {
      toast.danger(i18n.t('ui.profile_name_not_copied', { platform }));
    }
  }

  return (
    <ul className="sm-profile-links" aria-label={i18n.t('ui.links')}>
      {shown.map(link => {
        const name = links[link] ?? '';
        const Icon = profileLinkIcon(link);
        const platform = i18n.t(`profileLinks.${link}`);
        if (COPIED_LINKS.includes(link)) {
          return (
            <li key={link}>
              <button type="button" className="sm-profile-links__name" onClick={() => void copy(platform, name)}
                aria-label={i18n.t('ui.copy_profile_name', { platform, name })} title={i18n.t('ui.copy_profile_name', { platform, name })}>
                <Icon size={16} aria-hidden />
                <span>{name}</span>
                <Copy size={14} strokeWidth={2.25} aria-hidden />
              </button>
            </li>
          );
        }
        const href = profileLinkUrl(link, name);
        return href && (
          <li key={link}>
            <a className="sm-profile-links__icon" href={href} target="_blank" rel="noopener noreferrer"
              aria-label={i18n.t('ui.open_profile_link', { platform, name })} title={i18n.t('ui.open_profile_link', { platform, name })}>
              <Icon size={18} aria-hidden />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

// Spotify's own player for the track, artist, album or playlist; nothing for a link it can't play
export function SpotifyPlayer({ url }: { url: string }) {
  useTranslation();
  const embed = spotifyEmbedUrl(url);
  if (!embed) {
    return null;
  }
  return (
    <iframe className="sm-profile-spotify" src={embed} title={i18n.t('ui.spotify_player')} height={152} loading="lazy"
      allow="clipboard-write; encrypted-media; fullscreen; picture-in-picture" />
  );
}
