import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ErrorCode } from '../../../api/errors';
import { ProfileLink } from '../../../types/enums';
import { Button } from '../../components/button/Button';
import { TextField } from '../../components/field/TextField';
import { Banner } from '../../components/overlay/Banner';
import { useFormFeedback, type CodeField } from '../../utils/useFormFeedback';
import { profileLinkIcon } from './ProfileLinks.icons';
import type { ProfileLinks } from './ProfileLinks.shared';
import './profile.css';

export interface EditProfileLinksFormProps {
  links: ProfileLinks;
  onSubmit: (links: ProfileLinks) => Promise<void>;
}

// a link's mistake goes under its own field (#548)
const LINK_ERRORS: Partial<Record<ErrorCode, CodeField>> = {
  INVALID_PROFILE_USERNAME: params => String(params.link),
  INVALID_WEBSITE: 'WEBSITE',
  WEBSITE_NOT_HTTPS: 'WEBSITE',
  INVALID_SPOTIFY_LINK: 'SPOTIFY',
};

// what to type where it isn't just the username
const LINK_HINTS: Partial<Record<ProfileLink, string>> = {
  LINKEDIN: 'ui.profile_link_hint_linkedin',
  STEAM: 'ui.profile_link_hint_steam',
  XBOX: 'ui.profile_link_hint_xbox',
  PLAYSTATION: 'ui.profile_link_hint_playstation',
  WEBSITE: 'ui.profile_link_hint_website',
  SPOTIFY: 'ui.profile_link_hint_spotify',
};

// the links save on their own (#548): their endpoint is separate from the rest of the profile, so one Save for both
// could keep the links and still fail on the rest
export function EditProfileLinksForm({ links: saved, onSubmit }: EditProfileLinksFormProps) {
  const { t } = useTranslation();
  const feedback = useFormFeedback([], LINK_ERRORS);
  const [links, setLinks] = useState<ProfileLinks>(saved);

  return (
    <form
      className="sm-edit-profile__form"
      noValidate
      onSubmit={event => {
        event.preventDefault();
        void feedback.submit(() => onSubmit(links));
      }}
    >
      <div className="sm-edit-profile__link-grid">
        {ProfileLink.map(link => (
          <TextField key={link} label={t(`profileLinks.${link}`)} icon={profileLinkIcon(link)}
            value={links[link] ?? ''} onChange={event => setLinks(current => ({ ...current, [link]: event.target.value }))}
            hint={LINK_HINTS[link] && t(LINK_HINTS[link])} error={feedback.fieldError(link)}
            inputMode={link === 'WEBSITE' || link === 'SPOTIFY' ? 'url' : undefined} autoComplete="off" spellCheck={false} />
        ))}
      </div>
      {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
      <div className="sm-edit-profile__actions">
        <Button type="submit" loading={feedback.busy}>{t('profile.saveLinks')}</Button>
      </div>
    </form>
  );
}
