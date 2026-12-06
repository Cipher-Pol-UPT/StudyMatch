import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountActions } from '../src/components/navigation/AccountActions';
import i18n from '../src/i18n';
import { initialLanguage, LANGUAGE_STORAGE_KEY } from '../src/i18n/language';
import { LoginPage } from '../src/pages/login/LoginPage';
import { NotificationsProvider } from '../src/pages/notifications/NotificationsProvider';
import { Calendar, Rating, StudyMatchProvider } from '../src/studymatch-ui';
import type { CurrentUser } from '../src/types/currentUser';

const teacher: CurrentUser = {
  number: 9, name: 'Test Teacher', institutionalEmail: 'teacher@school.pt', role: 'TEACHER',
  mustChangePassword: false, personalityTestRequired: false,
};

beforeEach(async () => {
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  await i18n.changeLanguage('en-GB');
});

afterEach(() => {
  cleanup();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  vi.unstubAllGlobals();
});

describe('app language', () => {
  it('uses the first supported browser language and falls back to English', () => {
    expect(initialLanguage(localStorage, ['ja-JP', 'pt-BR', 'en-US'])).toBe('pt-PT');
    expect(initialLanguage(localStorage, ['ja-JP'])).toBe('en-GB');
    expect(initialLanguage(localStorage, ['fr-CA', 'pt-PT'])).toBe('fr-FR');
    expect(initialLanguage(localStorage, ['nl-BE', 'en-US'])).toBe('nl-NL');
    expect(initialLanguage(localStorage, ['it-CH'])).toBe('it-IT');
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'unsupported');
    expect(initialLanguage(localStorage, ['pt-PT'])).toBe('pt-PT');
    expect(initialLanguage({ getItem: () => { throw new Error('Storage blocked'); } }, ['pt-PT'])).toBe('pt-PT');
  });

  it('switches Login immediately and restores the choice ahead of the browser language', async () => {
    const renderLogin = () => render(<StudyMatchProvider><LoginPage onLoggedIn={vi.fn()} /></StudyMatchProvider>);
    renderLogin();
    fireEvent.change(screen.getByRole('combobox', { name: 'Language' }), { target: { value: 'pt' } });

    expect(await screen.findByRole('button', { name: 'Iniciar sessão' })).toBeTruthy();
    expect(screen.getByLabelText('Palavra-passe')).toBeTruthy();
    expect(document.documentElement.lang).toBe('pt-PT');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('pt');

    cleanup();
    await i18n.changeLanguage(initialLanguage(localStorage, ['en-US']));
    renderLogin();
    expect(screen.getByRole('combobox', { name: 'Idioma' })).toHaveProperty('value', 'pt');
  });

  it.each([
    ['es', 'Español', 'es-ES', 'Idioma'],
    ['fr', 'Français', 'fr-FR', 'Langue'],
    ['de', 'Deutsch', 'de-DE', 'Sprache'],
    ['it', 'Italiano', 'it-IT', 'Lingua'],
    ['nl', 'Nederlands', 'nl-NL', 'Taal'],
  ])('offers %s on Login and applies its locale', async (value, label, locale, pickerLabel) => {
    render(<StudyMatchProvider><LoginPage onLoggedIn={vi.fn()} /></StudyMatchProvider>);
    const picker = screen.getByRole('combobox', { name: 'Language' });
    expect(within(picker).getByRole('option', { name: label })).toBeTruthy();
    fireEvent.change(picker, { target: { value } });

    expect(await screen.findByRole('combobox', { name: pickerLabel })).toHaveProperty('value', value);
    expect(i18n.resolvedLanguage).toBe(value);
    expect(document.documentElement.lang).toBe(locale);
    expect(initialLanguage(localStorage, ['en-US'])).toBe(locale);
  });

  it('changes dates, decimal numbers and the document language from account settings', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('0')));
    render(<StudyMatchProvider><MemoryRouter>
      <NotificationsProvider role={teacher.role}>
        <AccountActions user={teacher} onLoggedOut={vi.fn()} />
      </NotificationsProvider>
      <Calendar defaultMonth={new Date(2026, 0, 1)} />
      <Rating value={4.5} readOnly showValue />
    </MemoryRouter></StudyMatchProvider>);

    expect(screen.getByText('January 2026')).toBeTruthy();
    expect(screen.getByText('4.5')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Settings' }));
    const settings = within(await screen.findByRole('dialog', { name: 'Settings' }));
    fireEvent.change(settings.getByRole('combobox', { name: 'Language' }), { target: { value: 'pt' } });

    expect(await screen.findByText(/janeiro de 2026/i)).toBeTruthy();
    expect(screen.getByText('4,5')).toBeTruthy();
    expect(document.documentElement.lang).toBe('pt-PT');
    expect(await screen.findByRole('dialog', { name: 'Definições' })).toBeTruthy();

    fireEvent.change(settings.getByRole('combobox', { name: 'Idioma' }), { target: { value: 'en' } });
    expect(await screen.findByText('January 2026')).toBeTruthy();
    expect(document.documentElement.lang).toBe('en-GB');
  });
});
