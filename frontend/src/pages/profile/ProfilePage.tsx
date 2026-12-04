import { ChevronRight, KeyRound, RefreshCw, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { getMyAttendance, getMyProfile } from '../../api/students';
import { Button, buttonClass, EmptyState, ProfileView, Spinner, useToast, type AchievementId } from '../../studymatch-ui';
import type { MyAttendanceData, StudentProfileData } from '../../types/studentProfile';
import { ExportCertificateDialog } from '../achievements/ExportCertificateDialog';
import { EditProfile } from './EditProfile';
import { toProfileView } from './toProfileView';
import './ProfilePage.css';

export interface ProfilePageProps {
  onSaved?: (saved: StudentProfileData) => void;
}

export function ProfilePage({ onSaved }: ProfilePageProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const { hash } = useLocation();
  const [profile, setProfile] = useState<StudentProfileData | null>(null);
  const [attendance, setAttendance] = useState<MyAttendanceData | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [exporting, setExporting] = useState<AchievementId | null>(null);

  useEffect(() => {
    let isCurrentAttempt = true;
    getMyProfile()
      .then(loaded => isCurrentAttempt && setProfile(loaded))
      .catch(() => isCurrentAttempt && setLoadFailed(true));
    // without it the profile still shows, just with no subjects under Academic
    getMyAttendance()
      .then(loaded => isCurrentAttempt && setAttendance(loaded))
      .catch(() => undefined);
    return () => {
      isCurrentAttempt = false;
    };
  }, [loadAttempt]);

  // an attendance warning opens /profile#attendance-<edition>, the row is there once both have loaded
  useEffect(() => {
    if (profile && attendance && hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView?.({ block: 'center' });
    }
  }, [profile, attendance, hash]);

  function tryLoadingAgain() {
    setLoadFailed(false);
    setLoadAttempt(attempt => attempt + 1);
  }

  function showSavedProfile(saved: StudentProfileData) {
    setProfile(saved);
    setIsEditing(false);
    onSaved?.(saved);
    toast.success(t('profile.saved'));
  }

  function showSavedLinks(saved: StudentProfileData) {
    setProfile(saved);
    onSaved?.(saved);
    toast.success(t('profile.linksSaved'));
  }

  if (loadFailed) {
    return (
      <div className="profile-page profile-page--centered">
        <EmptyState
          icon={UserRound}
          title={t('common.unexpectedError')}
          action={<Button variant="secondary" icon={RefreshCw} onClick={tryLoadingAgain}>{t('profile.tryAgain')}</Button>}
        />
      </div>
    );
  }

  if (profile === null) {
    return (
      <div className="profile-page profile-page--centered">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="profile-page">
      {isEditing ? (
        <EditProfile profile={profile} onSaved={showSavedProfile} onLinksSaved={showSavedLinks} onCancel={() => setIsEditing(false)} />
      ) : (
        <ProfileView
          profile={toProfileView(profile, attendance)}
          onExportCertificate={setExporting}
          viewer={{ showPrivate: true, canEdit: true }}
          onEdit={() => setIsEditing(true)}
          actions={
            <Link className={buttonClass({ variant: 'ghost' })} to="/change-password">
              <KeyRound size={18} strokeWidth={2.25} aria-hidden />
              <span className="sm-btn__label">{t('nav.changePassword')}</span>
            </Link>
          }
          badgesAction={
            <Link className={buttonClass({ variant: 'ghost', size: 'sm' })} to="/achievements">
              <span className="sm-btn__label">{t('achievements.seeAll')}</span>
              <ChevronRight size={16} strokeWidth={2.25} aria-hidden />
            </Link>
          }
        />
      )}
      <ExportCertificateDialog open={exporting !== null} earned={toProfileView(profile).achievements ?? []}
        chosen={exporting === null ? [] : [exporting]} onClose={() => setExporting(null)} />
    </div>
  );
}
