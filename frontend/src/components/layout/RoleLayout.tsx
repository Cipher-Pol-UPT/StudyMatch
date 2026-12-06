import { Bell, House, KeyRound } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell, Logo, type NavItem, type NavSection } from '../../studymatch-ui';
import type { CurrentUser } from '../../types/currentUser';
import type { NavigationSection } from '../../types/navigation';
import { AccountPasswordPage } from '../../pages/password/AccountPasswordPage';
import { FeaturePlaceholder } from '../feedback/FeaturePlaceholder';
import { AccountActions } from '../navigation/AccountActions';
import { QuickNav, type QuickPage } from '../navigation/QuickNav';
import { NotificationsPage } from '../../pages/notifications/NotificationsPage';
import { NotificationsProvider } from '../../pages/notifications/NotificationsProvider';
import { NotFoundPage } from '../../pages/notFound/NotFoundPage';
import { RoleHomePage } from './RoleHomePage';
import '../../styles/appShell.css';
import '../../styles/roleLayout.css';
import { HelpdeskOpenContext, useHelpdeskOpenCount } from '../../pages/help/helpdeskOpen';
import { useUnreadChats } from '../../hooks/useUnreadChats';
import { TutorApplicationsPendingContext, useTutorApplicationsPendingCount } from '../../pages/teacher/tutorApplicationsPending';
import { workspaceRouteContext } from '../../workspacePaths';

interface RoleLayoutProps {
  currentUser: CurrentUser;
  sections: NavigationSection[];
  onLoggedOut: () => void;
  activePath?: string;
  // the <Route>s of the role's ready sections
  children?: ReactNode;
}

export function RoleLayout({ currentUser, sections, onLoggedOut, activePath, children }: RoleLayoutProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const selectedPath = activePath ?? pathname;
  const current = sections.find(section => section.path === selectedPath)
    ?? sections.find(section => selectedPath.startsWith(`${section.path}/`));
  // the unread messages show on the Chats item, for the roles that have one (#201)
  const unread = useUnreadChats(sections.some(section => section.key === 'chats'));
  // and the Open tickets on Helpdesk, for Staff and the administrators (#365)
  const open = useHelpdeskOpenCount(sections.some(section => section.key === 'helpdesk'));
  // and the tutor applications waiting on Tutor applications, for teachers (#527)
  const pending = useTutorApplicationsPendingCount(sections.some(section => section.key === 'tutorApplications'));
  const toItem = (section: NavigationSection): NavItem => ({
    label: t(`workspace.sections.${section.key}`),
    icon: section.icon,
    href: section.path,
    active: section === current,
    badge: section.key === 'chats' ? unread : section.key === 'helpdesk' ? open.count
      : section.key === 'tutorApplications' ? pending.count : undefined,
  });
  const comingSoon = sections.filter(section => !section.ready);
  const nav: NavSection[] = [
    {
      title: t(`workspace.roles.${currentUser.role}`),
      // Home is the logo now (#667)
      items: sections.filter(section => section.ready).map(toItem),
    },
    ...(comingSoon.length ? [{ title: t('nav.comingSoon'), items: comingSoon.map(toItem), muted: true }] : []),
  ];
  // what the search and the G shortcuts can open (#537)
  const quickPages: QuickPage[] = [
    { key: 'home', label: t('nav.home'), icon: House, path: '/' },
    ...sections.filter(section => section.ready).map(section => ({ key: section.key, label: t(`workspace.sections.${section.key}`), icon: section.icon, path: section.path })),
    { key: 'notifications', label: t('nav.notifications'), icon: Bell, path: '/notifications' },
    { key: 'changePassword', label: t('auth.changePassword'), icon: KeyRound, path: '/change-password' },
  ];

  const routes = <>
    <Route path="/" element={<RoleHomePage currentUser={currentUser} sections={sections} />} />
    {children}
    {sections.filter(section => !section.ready).map(section => (
      <Route key={section.path} path={section.path} element={<FeaturePlaceholder section={section} />} />
    ))}
    <Route path="/change-password" element={<AccountPasswordPage />} />
    <Route path="/notifications" element={<NotificationsPage />} />
    <Route path="*" element={<NotFoundPage />} />
  </>;
  // without the trailing slashes, a loop so a long run of them can't make a regex backtrack
  let path = pathname.toLowerCase();
  while (path.endsWith('/')) path = path.slice(0, -1);
  path ||= '/';
  const parent = sections.find(section => path.startsWith(`${section.path}/`))
    ?? (activePath && activePath !== pathname ? current : undefined);
  const breadcrumbs = [{ label: t('nav.home'), href: path === '/' ? undefined : '/' }];
  const { notFound, hasPageBreadcrumbs } = workspaceRouteContext(routes, pathname);
  if (parent && !notFound && !hasPageBreadcrumbs) {
    breadcrumbs.push({ label: t(`workspace.sections.${parent.key}`), href: parent.path });
  }
  // a section's own page ends on its name, not on Home (#672)
  const page = sections.find(section => section.path.toLowerCase() === path);
  if (page && page.path !== '/' && !notFound && !hasPageBreadcrumbs) {
    breadcrumbs.push({ label: t(`workspace.sections.${page.key}`), href: undefined });
  }

  return (
    <NotificationsProvider role={currentUser.role}>
    <HelpdeskOpenContext.Provider value={open}>
    <TutorApplicationsPendingContext.Provider value={pending}>
    <AppShell
      brand={<Logo size={28} />}
      brandHref="/"
      brandLabel={t('nav.homeLink')}
      nav={nav}
      breadcrumbs={hasPageBreadcrumbs ? undefined : breadcrumbs}
      search={<QuickNav role={currentUser.role} pages={quickPages} />}
      actions={<AccountActions user={currentUser} onLoggedOut={onLoggedOut} />}
      linkAs={Link}
      className="app-shell"
      routeKey={pathname}
    >
      <Routes>{routes}</Routes>
    </AppShell>
    </TutorApplicationsPendingContext.Provider>
    </HelpdeskOpenContext.Provider>
    </NotificationsProvider>
  );
}
