import { MotionConfig, motion } from 'framer-motion';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { login } from '../../api/auth';
import { isBackendError } from '../../api/errors';
import { LanguagePicker } from '../../components/navigation/LanguagePicker';
import { AuthLayout, BlockedNotice, LoginForm, ThemeSwitcher, useToast } from '../../studymatch-ui';
import type { CurrentUser } from '../../types/currentUser';
import type { LoginInput } from '../../types/forms';
import { ContactSupport } from './ContactSupport';
import { ForgotPassword } from './ForgotPassword';
import { RevealText } from './RevealText';
import './login.css';

export interface LoginPageProps {
  onLoggedIn: (user: CurrentUser) => void;
}

type LoginView = 'login' | 'accountBlocked' | 'forgotPassword' | 'contactSupport';

// /?contact opens Contact support straight away, like the link on a ticket's page that no longer works (#367)
export const CONTACT_SUPPORT_PATH = '/?contact';
const firstView = (): LoginView => new URLSearchParams(window.location.search).has('contact') ? 'contactSupport' : 'login';

export function LoginPage({ onLoggedIn }: LoginPageProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [view, setView] = useState<LoginView>(firstView);

  // back to the login view without /?contact, so a refresh doesn't open the form again
  function backFromContactSupport() {
    if (window.location.search) window.history.replaceState(null, '', window.location.pathname);
    setView('login');
  }

  async function handleLogin(credentials: LoginInput) {
    try {
      onLoggedIn(await login(credentials));
    } catch (error) {
      if (isBackendError(error) && error.code === 'ACCOUNT_BLOCKED') {
        setView('accountBlocked');
        return;
      }
      throw error;
    }
  }

  function showLoginAfterPasswordReset() {
    setView('login');
    toast.success(t('auth.passwordReset'));
  }

  return (
    <MotionConfig reducedMotion="user">
      <AuthLayout centerBrand hideArt hideFooter topRight={<div className="login__settings"><LanguagePicker /><ThemeSwitcher /></div>}
        headline={<RevealText text={t('auth.headline')} />}>
        <FadeIn key={view}>
          {view === 'accountBlocked' && (
            <BlockedNotice message={<p>{t('errors.ACCOUNT_BLOCKED')}</p>} contact={{ label: t('support.link'), href: CONTACT_SUPPORT_PATH }} onBack={() => setView('login')} />
          )}
          {view === 'forgotPassword' && (
            <ForgotPassword onPasswordReset={showLoginAfterPasswordReset} onBack={() => setView('login')} />
          )}
          {view === 'contactSupport' && <ContactSupport onBack={backFromContactSupport} />}
          {view === 'login' && (
            <>
              <LoginForm onSubmit={handleLogin} onForgotPassword={() => setView('forgotPassword')} />
              <p className="sm-auth__muted login__support">
                {t('support.cantLogIn')} <button className="sm-auth__link" type="button" onClick={() => setView('contactSupport')}>{t('support.link')}</button>
              </p>
            </>
          )}
        </FadeIn>
      </AuthLayout>
    </MotionConfig>
  );
}

function FadeIn({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
