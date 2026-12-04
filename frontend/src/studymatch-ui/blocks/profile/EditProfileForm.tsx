import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ErrorCode } from '../../../api/errors';
import type { Language, ProfileLink } from '../../../types/enums';
import { Language as LANGUAGE_CODES, ProfileLink as PROFILE_LINKS } from '../../../types/enums';
import type { FormFeedbackProps } from '../../../types/forms';
import { Button } from '../../components/button/Button';
import { Chip } from '../../components/chip/Chip';
import { TagInput } from '../../components/chip/TagInput';
import { Textarea } from '../../components/field/Textarea';
import { TextField } from '../../components/field/TextField';
import { Banner } from '../../components/overlay/Banner';
import { cx } from '../../utils/cx';
import { useFormFeedback, type CodeField } from '../../utils/useFormFeedback';
import { profileLinkIcon } from './ProfileLinks.icons';
import type { ProfileLinks } from './ProfileLinks.shared';
import type { StudentProfile } from './ProfileView';
import './profile.css';

export interface ProfileEdits { aboutMe: string; skills: string[]; interests: string[]; languages: Language[]; links: ProfileLinks }
export interface EditProfileFormProps extends FormFeedbackProps {
  profile: StudentProfile; onSubmit: (edits: ProfileEdits) => Promise<void>; onCancel?: () => void;
}

// a link's mistake goes under its own field (#548)
const LINK_ERRORS: Partial<Record<ErrorCode, CodeField>> = {
  INVALID_PROFILE_USERNAME: params => `links.${String(params.link)}`,
  INVALID_WEBSITE: 'links.WEBSITE',
  WEBSITE_NOT_HTTPS: 'links.WEBSITE',
  INVALID_SPOTIFY_LINK: 'links.SPOTIFY',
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

export function EditProfileForm({ profile, onSubmit, onCancel, fieldErrors }: EditProfileFormProps) {
  const { t } = useTranslation();
  const feedback = useFormFeedback(fieldErrors, LINK_ERRORS);
  const languagesErrorId = useId();
  const [aboutMe, setAboutMe] = useState(profile.aboutMe ?? '');
  const [skills, setSkills] = useState(profile.skills);
  const [interests, setInterests] = useState(profile.interests);
  const [languages, setLanguages] = useState(profile.languages);
  const [links, setLinks] = useState<ProfileLinks>(profile.links ?? {});
  const languagesError = feedback.fieldError('languages');

  function toggleLanguage(code: Language) {
    setLanguages(list => list.includes(code) ? list.filter(item => item !== code) : [...list, code]);
  }

  return (
    <form
      className="sm-edit-profile__form"
      noValidate
      onSubmit={event => {
        event.preventDefault();
        void feedback.submit(() => onSubmit({ aboutMe, skills, interests, languages, links }));
      }}
    >
      <div className="sm-edit-profile__fields">
        <Textarea label={t('fields.aboutMe')} value={aboutMe} onChange={event => setAboutMe(event.target.value)} error={feedback.fieldError('aboutMe')} />
        <TagInput label={t('fields.skills')} value={skills} onValueChange={setSkills} error={feedback.fieldError('skills')} />
        <TagInput label={t('fields.interests')} value={interests} onValueChange={setInterests} error={feedback.fieldError('interests')} />
        <fieldset
          className={cx('sm-edit-profile__languages', !!languagesError && 'sm-edit-profile__languages--error')}
          aria-describedby={languagesError ? languagesErrorId : undefined}
        >
          <legend className="sm-edit-profile__legend">{t('fields.languages')}</legend>
          <div className="sm-chip-group">
            {LANGUAGE_CODES.map(code => (
              <Chip key={code} selected={languages.includes(code)} onClick={() => toggleLanguage(code)}>
                {t(`languages.${code}`)}
              </Chip>
            ))}
          </div>
          {languagesError && <p id={languagesErrorId} className="sm-edit-profile__error" role="alert">{languagesError}</p>}
        </fieldset>
        <fieldset className="sm-edit-profile__links">
          <legend className="sm-edit-profile__legend">{t('fields.links')}</legend>
          <div className="sm-edit-profile__link-grid">
            {PROFILE_LINKS.map(link => (
              <TextField key={link} label={t(`profileLinks.${link}`)} icon={profileLinkIcon(link)}
                value={links[link] ?? ''} onChange={event => setLinks(current => ({ ...current, [link]: event.target.value }))}
                hint={LINK_HINTS[link] && t(LINK_HINTS[link])} error={feedback.fieldError(`links.${link}`)}
                inputMode={link === 'WEBSITE' || link === 'SPOTIFY' ? 'url' : undefined} autoComplete="off" spellCheck={false} />
            ))}
          </div>
        </fieldset>
      </div>
      {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
      <div className="sm-edit-profile__actions">
        {onCancel && <Button variant="secondary" onClick={onCancel} disabled={feedback.busy}>{t('common.cancel')}</Button>}
        <Button type="submit" loading={feedback.busy}>{t('common.save')}</Button>
      </div>
    </form>
  );
}
