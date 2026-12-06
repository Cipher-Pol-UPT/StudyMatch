import { cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '../src/i18n';
import { LandingPage } from '../src/pages/landing/LandingPage';
import { DARK_PALETTE, StudyMatchProvider, THEME_STORAGE_KEY } from '../src/studymatch-ui';

const root = document.documentElement;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  localStorage.clear();
  root.removeAttribute('style');
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  root.removeAttribute('style');
});

describe('landing page in the theme editor (#557)', () => {
  it('has no colours of its own, only the theme\'s tokens', () => {
    // Arrange
    const css = readFileSync(resolve(__dirname, '../src/pages/landing/landingPage.css'), 'utf8');

    // Act
    const fixed = css.match(/#[0-9a-f]{3,8}\b|\b(rgba?|hsla?)\(/gi);

    // Assert: the mode decides light or dark, not the page
    expect(fixed).toBeNull();
    expect(css).not.toContain('color-scheme');
  });

  it('opens in the saved dark mode, with the Appearance button to change it', () => {
    // Arrange
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ hue: 0, saturation: 1, lightness: 1, mode: 'dark' }));

    // Act
    render(<StudyMatchProvider><MemoryRouter><LandingPage /></MemoryRouter></StudyMatchProvider>);

    // Assert
    expect(root.style.getPropertyValue('--sm-canvas')).toBe(DARK_PALETTE['--sm-canvas']);
    expect(root.style.getPropertyValue('color-scheme')).toBe('dark');
    expect(screen.getByRole('button', { name: 'Appearance' })).toBeTruthy();
  });
});
