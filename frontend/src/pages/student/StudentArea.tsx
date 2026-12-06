import { House, LogOut, Settings } from 'lucide-react';
import { useState } from 'react';
import { MapPage } from '../map/MapPage';
import { useTranslation } from 'react-i18next';
import { Link, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useSignOut } from '../../components/navigation/useSignOut';
import { SettingsDialog } from '../../components/navigation/SettingsDialog';
import { QuickNav, type QuickPage } from '../../components/navigation/QuickNav';
import { AppShell, Avatar, EmptyState, Logo, Menu, ThemeSwitcher, type MenuEntry, type NavItem, type NavSection } from '../../studymatch-ui';
import type { CurrentUser } from '../../types/currentUser';
import { AchievementsPage } from '../achievements/AchievementsPage';
import { CalendarPage } from '../calendar/CalendarPage';
import { AllGradesPage } from './grades/AllGradesPage';
import { MyGroupsPage } from './groups/MyGroupsPage';
import { MissionsPage } from './missions/MissionsPage';
import { StorePage } from './store/StorePage';
import { MyTicketsPage } from '../help/MyTicketsPage';
import { TicketPage } from '../help/TicketPage';
import { NewAchievement } from '../notifications/NewAchievement';
import { NotificationsBell } from '../notifications/NotificationsBell';
import { NotificationsPage } from '../notifications/NotificationsPage';
import { NotificationsProvider } from '../notifications/NotificationsProvider';
import { NotFoundPage } from '../notFound/NotFoundPage';
import { StudentInformationPage } from './information/StudentInformationPage';
import { ChatsPage } from '../chats/ChatsPage';
import { ClassmateProfilePage } from './ClassmateProfilePage';
import type { ChatContactData } from '../../types/chat';
import { HomePage } from '../home/HomePage';
import { AccountPasswordPage } from '../password/AccountPasswordPage';
import { ProfilePage } from '../profile/ProfilePage';
import { StudyRoomsPage } from '../studyRooms/StudyRoomsPage';
import { MySubjectsPage } from './subjects/MySubjectsPage';
import { StudentSubjectPage } from './subjects/StudentSubjectPage';
import { ACCOUNT, SECTIONS, type Section } from './sections';
import '../../styles/appShell.css';
import './student.css';
import { useMyProfile } from './useMyProfile';
import { useUnreadChats } from '../../hooks/useUnreadChats';
import { chatPaths, detailPaths, pageBreadcrumbsHandle, workspaceRouteContext } from '../../workspacePaths';

const PROFILE_PATH = '/profile';
const CHANGE_PASSWORD_PATH = '/change-password';
// only students have a profile to open; teachers in Chats don't
const classmatePath = (contact: ChatContactData) => contact.role === 'STUDENT' ? `/classmates/${contact.number}` : undefined;

export interface StudentAreaProps {
  currentUser: CurrentUser;
  onLoggedOut: () => void;
}

function StudyRoomsRoute({ currentUser }: { currentUser: CurrentUser }) {
  const [params, setParams] = useSearchParams();
  return <StudyRoomsPage currentUser={currentUser} ratingRoom={params.get('rate')} onCloseRatingLink={() => {
    const next = new URLSearchParams(params);
    next.delete('rate');
    setParams(next, { replace: true });
  }} />;
}

export function StudentArea({ currentUser, onLoggedOut }: StudentAreaProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { profile, failed, showSavedProfile, showWearing } = useMyProfile();
  const pages = [...SECTIONS, ...ACCOUNT];
  // the unread messages show on the Chats item (#201)
  const unread = useUnreadChats(true);
  const toItem = (s: Section): NavItem => ({
    label: t(`nav.${s.key}`), icon: s.icon, href: s.path, active: pathname.startsWith(s.path), badge: s.key === 'chats' ? unread : undefined,
  });
  const comingSoon = SECTIONS.filter((s) => !s.ready);
  const nav: NavSection[] = [
    // Home is the logo now (#667)
    { items: SECTIONS.filter((s) => s.ready).map(toItem) },
    ...(comingSoon.length ? [{ title: t('nav.comingSoon'), items: comingSoon.map(toItem), muted: true }] : []),
  ];

  // what the search and the G shortcuts can open (#537)
  const quickPages: QuickPage[] = [
    { key: 'home', label: t('nav.home'), icon: House, path: '/' },
    ...[...SECTIONS.filter((s) => s.ready), ...ACCOUNT].map((s) => ({ key: s.key, label: t(`nav.${s.key}`), icon: s.icon, path: s.path })),
  ];

  const routes = <>
    <Route path="/" element={<HomePage currentUser={currentUser} profile={profile} failed={failed} />} />
    <Route path={PROFILE_PATH} element={<ProfilePage onSaved={showSavedProfile} />} />
    <Route path="/map" element={<MapPage nextClass />} />
    <Route path="/study-rooms" element={<StudyRoomsRoute currentUser={currentUser} />} />
    <Route path="/chats" element={<ChatsPage student me={currentUser.number} profilePath={classmatePath} />} />
    <Route path={chatPaths.direct} element={<ChatsPage student me={currentUser.number} profilePath={classmatePath} />} />
    <Route path={chatPaths.group} element={<ChatsPage student me={currentUser.number} profilePath={classmatePath} />} />
    <Route path={chatPaths.open} element={<ChatsPage student me={currentUser.number} profilePath={classmatePath} />} />
    <Route path={chatPaths.blocked} element={<ChatsPage student me={currentUser.number} profilePath={classmatePath} view="blocked" />} />
    <Route path={detailPaths.classmate} element={<ClassmateProfilePage myNumber={currentUser.number} profilePath={PROFILE_PATH} />} />
    <Route path="/student-information" element={<StudentInformationPage />} />
    <Route path={CHANGE_PASSWORD_PATH} element={<AccountPasswordPage />} />
    <Route path={detailPaths.achievements} handle={pageBreadcrumbsHandle} element={<AchievementsPage profile={profile} failed={failed} />} />
    <Route path="/notifications" element={<NotificationsPage />} />
    <Route path="/subjects" element={<MySubjectsPage />} />
    <Route path="/calendar" element={<CalendarPage role="STUDENT" />} />
    <Route path={detailPaths.subject} handle={pageBreadcrumbsHandle} element={<StudentSubjectPage me={currentUser.number} profilePath={PROFILE_PATH} />} />
    <Route path="/help" element={<MyTicketsPage />} />
    <Route path={detailPaths.ticket} element={<TicketPage me={currentUser.number} myName={currentUser.name} />} />
    <Route path="/grades" element={<AllGradesPage />} />
    <Route path="/groups" element={<MyGroupsPage me={currentUser.number} profilePath={PROFILE_PATH} />} />
    <Route path="/missions" element={<MissionsPage />} />
    <Route path="/store" element={<StorePage onWearingChanged={showWearing} />} />
    {pages.filter((p) => ![PROFILE_PATH, '/study-rooms', '/chats', '/subjects', '/grades', '/groups', '/student-information', '/help', CHANGE_PASSWORD_PATH, '/notifications', '/missions', '/store'].includes(p.path)).map((p) => (
      <Route key={p.path} path={p.path} element={<EmptyState icon={p.icon} title={t(`nav.${p.key}`)} body={t('placeholder.comingSoon')} />} />
    ))}
    <Route path="*" element={<NotFoundPage />} />
  </>;
  // without the trailing slashes, a loop so a long run of them can't make a regex backtrack
  let path = pathname.toLowerCase();
  while (path.endsWith('/')) path = path.slice(0, -1);
  path ||= '/';
  const parent = pages.find(page => path.startsWith(`${page.path}/`));
  const breadcrumbs = [{ label: t('nav.home'), href: path === '/' ? undefined : '/' }];
  const { notFound, hasPageBreadcrumbs } = workspaceRouteContext(routes, pathname);
  if (parent && !notFound && !hasPageBreadcrumbs) {
    breadcrumbs.push({ label: t(`nav.${parent.key}`), href: parent.path });
  }
  // a section's own page ends on its name, not on Home (#672)
  const page = pages.find(item => item.path.toLowerCase() === path);
  if (page && page.path !== '/' && !notFound && !hasPageBreadcrumbs) {
    breadcrumbs.push({ label: t(`nav.${page.key}`), href: undefined });
  }

  return (
    <NotificationsProvider role={currentUser.role}>
    <AppShell
      brand={<Logo size={28} />}
      brandHref="/"
      brandLabel={t('nav.homeLink')}
      nav={nav}
      breadcrumbs={hasPageBreadcrumbs ? undefined : breadcrumbs}
      search={<QuickNav role={currentUser.role} pages={quickPages} />}
      actions={<><NotificationsBell /><ThemeSwitcher /><ProfileMenu user={currentUser} avatarUrl={profile?.avatarUrl ?? undefined} onLoggedOut={onLoggedOut} /></>}
      linkAs={Link}
      className="app-shell"
      routeKey={pathname}
    >
      <Routes>{routes}</Routes>
      <NewAchievement />
    </AppShell>
    </NotificationsProvider>
  );
}

interface ProfileMenuProps {
  user: CurrentUser;
  avatarUrl?: string;
  onLoggedOut: () => void;
}

function ProfileMenu({ user, avatarUrl, onLoggedOut }: ProfileMenuProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { signOut, busy } = useSignOut(onLoggedOut);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const items: MenuEntry[] = [
    { type: 'label', label: user.name },
    { label: t('nav.settings'), icon: Settings, onSelect: () => setSettingsOpen(true) },
    ...ACCOUNT.map((a): MenuEntry => ({ label: t(`nav.${a.key}`), icon: a.icon, onSelect: () => navigate(a.path) })),
    { type: 'separator' },
    { label: t('nav.logout'), icon: LogOut, danger: true, disabled: busy, onSelect: () => { void signOut(); } },
  ];

  return (
    <>
      <Menu
        label={t('nav.accountMenu')}
        items={items}
        trigger={
          <button type="button" className="profile-menu__trigger" aria-label={t('nav.accountMenu')}>
            <Avatar name={user.name} src={avatarUrl} size={36} />
          </button>
        }
      />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}
