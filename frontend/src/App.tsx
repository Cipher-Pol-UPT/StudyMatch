import { AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';
import { createBrowserRouter, Navigate, Route, RouterProvider, Routes, useLocation, useNavigate } from 'react-router-dom';
import { getCurrentUser } from './api/auth';
import { connectChatSocket, disconnectChatSocket } from './api/chatSocket';
import { forgetConversations } from './pages/chats/conversations';
import { LoginPage } from './pages/login/LoginPage';
import { GetStartedPage, LandingPage } from './pages/landing/LandingPage';
import { NotFoundPage } from './pages/notFound/NotFoundPage';
import { ChangePasswordPage } from './pages/password/ChangePasswordPage';
import { HelpBeforeTest, HelpLink } from './pages/help/HelpBeforeTest';
import { PersonalityTestPage } from './pages/personality/PersonalityTestPage';
import { StudentArea } from './pages/student/StudentArea';
import { AdminArea } from './pages/admin/AdminArea';
import { StaffArea } from './pages/staff/StaffArea';
import { TeacherArea } from './pages/teacher/TeacherArea';
import { GuestTicketPage } from './pages/support/GuestTicketPage';
import { VerifyCertificatePage } from './pages/verify/VerifyCertificatePage';
import { LoadingScreen } from './studymatch-ui';
import type { CurrentUser } from './types/currentUser';
import { isWorkspacePath } from './workspacePaths';

// a data router around the app's own routes, so a page with changes not saved can ask before any navigation, the
// browser's Back included (#662). Made once per App, so it starts from the address it opens on
export default function App() {
  const [router] = useState(() => createBrowserRouter([{ path: '*', element: <AppRoutes /> }]));
  return <RouterProvider router={router} />;
}

function AppRoutes() {
  // a certificate's QR code and the link a guest gets for their ticket work for anyone, so they're outside the session
  return (
    <Routes>
      <Route path="/verify/:code" element={<VerifyCertificatePage />} />
      <Route path="/support/:token" element={<GuestTicketPage />} />
      <Route path="*" element={<ApplicationSession />} />
    </Routes>
  );
}

function ApplicationSession() {
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);

  useEffect(() => {
    getCurrentUser()
      .then(setCurrentUser)
      .catch(() => setCurrentUser(null))
      .finally(() => setIsCheckingSession(false));
  }, []);

  const canChat = currentUser !== null && canUseChats(currentUser);
  useEffect(() => {
    if (!canChat) {
      return;
    }
    connectChatSocket();
    return () => { void disconnectChatSocket(); };
  }, [canChat]);

  return (
    <>
      <AnimatePresence>{isCheckingSession && <LoadingScreen key="loading" />}</AnimatePresence>
      {!isCheckingSession && <SessionPage currentUser={currentUser} setCurrentUser={setCurrentUser} />}
    </>
  );
}

// the backend only opens the chat socket for these, after the password change and the personality test
function canUseChats(user: CurrentUser): boolean {
  return (user.role === 'STUDENT' || user.role === 'TEACHER') && !user.mustChangePassword && !user.personalityTestRequired;
}

interface SessionPageProps {
  currentUser: CurrentUser | null;
  setCurrentUser: (user: CurrentUser | null) => void;
}

function SessionPage({ currentUser, setCurrentUser }: SessionPageProps) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const isPublicEntry = pathname === '/' || pathname === '/login' || pathname === '/get-started';

  useEffect(() => {
    if (isPublicEntry && !window.location.hash) {
      document.documentElement.scrollTo?.({ top: 0, behavior: 'instant' });
    }
  }, [isPublicEntry, pathname]);

  if (currentUser === null) {
    if (pathname === '/') {
      return new URLSearchParams(search).has('contact')
        ? <Navigate to={{ pathname: '/login', search }} replace />
        : <LandingPage />;
    }
    if (pathname === '/get-started') return <GetStartedPage />;
    // Explicit public routes go before this workspace deep-link check.
    return pathname === '/login' || isWorkspacePath(pathname) ? <LoginPage onLoggedIn={setCurrentUser} /> : <NotFoundPage standalone />;
  }

  if (pathname === '/login' || pathname === '/get-started') return <Navigate to="/" replace />;

  const needsPersonalityTest = currentUser.role === 'STUDENT' && currentUser.personalityTestRequired;
  if ((currentUser.mustChangePassword || needsPersonalityTest) && !isWorkspacePath(pathname)) {
    return <NotFoundPage standalone />;
  }

  const onLoggedOut = () => {
    forgetConversations();
    setCurrentUser(null);
    navigate('/login', { replace: true });
  };

  if (currentUser.mustChangePassword) {
    return <ChangePasswordPage onPasswordChanged={setCurrentUser} onLoggedOut={onLoggedOut} />;
  }

  // Help works before the test too (#363)
  if (needsPersonalityTest) {
    return (
      <Routes>
        <Route path="/help/*" element={<HelpBeforeTest me={currentUser.number} myName={currentUser.name} />} />
        <Route path="*" element={<PersonalityTestPage help={<HelpLink />} me={currentUser.number} onCompleted={() => setCurrentUser({ ...currentUser, personalityTestRequired: false })} />} />
      </Routes>
    );
  }

  switch (currentUser.role) {
    case 'ADMIN':
      return <AdminArea key={currentUser.number} currentUser={currentUser} onLoggedOut={onLoggedOut} />;
    case 'STAFF':
      return <StaffArea key={currentUser.number} currentUser={currentUser} onLoggedOut={onLoggedOut} />;
    case 'TEACHER':
      return <TeacherArea key={currentUser.number} currentUser={currentUser} onLoggedOut={onLoggedOut} />;
    case 'STUDENT':
      return <StudentArea key={currentUser.number} currentUser={currentUser} onLoggedOut={onLoggedOut} />;
  }
}
