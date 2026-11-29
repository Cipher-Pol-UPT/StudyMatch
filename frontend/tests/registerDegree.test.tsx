import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDegrees, registerDegree } from '../src/api/degrees';
import i18n from '../src/i18n';
import { StaffDegreesPage } from '../src/pages/staff/StaffDegreesPage';
import { StudyMatchProvider } from '../src/studymatch-ui';

vi.mock('../src/api/degrees', () => ({
  getDegrees: vi.fn(),
  registerDegree: vi.fn(),
  renameDegree: vi.fn(),
}));

const degrees = [{ id: 2, name: 'Test Informatics', curricularYears: 3 }, { id: 1, name: 'Test Architecture', curricularYears: 5 }];
const dialog = () => screen.getByRole('dialog', { name: 'New degree programme' });
// the name and years cells, the row also has the Rename button
const rows = () => screen.getAllByRole('row').slice(1).map(row => [...row.querySelectorAll('td')].slice(0, 2).map(cell => cell.textContent));

function renderPage() {
  render(<StudyMatchProvider><StaffDegreesPage /></StudyMatchProvider>);
}

async function submit(name: string, increases = 0) {
  fireEvent.click(await screen.findByRole('button', { name: 'New degree programme' }));
  fireEvent.change(within(dialog()).getByLabelText('Name'), { target: { value: name } });
  for (let i = 0; i < increases; i++) fireEvent.click(within(dialog()).getByRole('button', { name: 'Increase' }));
  fireEvent.click(within(dialog()).getByRole('button', { name: 'Register degree programme' }));
}

afterEach(() => {
  cleanup();
  vi.mocked(registerDegree).mockReset();
});
beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.mocked(getDegrees).mockResolvedValue(degrees);
});

describe('register degree', () => {
  it('lists the degree programmes by name with their curricular years', async () => {
    renderPage();
    await screen.findByText('Test Architecture');
    expect(rows()).toEqual([['Test Architecture', '5'], ['Test Informatics', '3']]);
  });

  it('shows an empty state with the new degree programme button', async () => {
    vi.mocked(getDegrees).mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText('No degree programmes yet')).toBeTruthy();
    // the header one and the one in the empty state
    expect(screen.getAllByRole('button', { name: 'New degree programme' })).toHaveLength(2);
  });

  it('shows the error with a retry when the list does not load', async () => {
    vi.mocked(getDegrees).mockRejectedValueOnce(new Error('offline'));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Test Architecture')).toBeTruthy();
  });

  it('starts at 3 curricular years and only goes from 1 to 6', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New degree programme' }));
    const years = within(dialog()).getByRole('spinbutton', { name: 'Curricular years' });
    expect(years.getAttribute('aria-valuenow')).toBe('3');
    expect(years.getAttribute('aria-valuemin')).toBe('1');
    expect(years.getAttribute('aria-valuemax')).toBe('6');
  });

  it('sends the trimmed name and the chosen years, then adds the programme in order and confirms it', async () => {
    vi.mocked(registerDegree).mockResolvedValue({ id: 3, name: 'Test Engineering', curricularYears: 5 });
    renderPage();
    await submit('  Test Engineering ', 2);

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New degree programme' })).toBeNull());
    expect(registerDegree).toHaveBeenCalledWith({ name: 'Test Engineering', curricularYears: 5 });
    expect(rows()).toEqual([['Test Architecture', '5'], ['Test Engineering', '5'], ['Test Informatics', '3']]);
    expect(await screen.findByText('Degree programme Test Engineering registered.')).toBeTruthy();
  });

  it('keeps the form open with a warning under the name when it is taken', async () => {
    vi.mocked(registerDegree).mockRejectedValue({ code: 'DEGREE_ALREADY_EXISTS' });
    renderPage();
    await submit('Test Informatics');

    expect(await within(dialog()).findByText('A degree with this name already exists.')).toBeTruthy();
    expect(within(dialog()).getByLabelText('Name').getAttribute('aria-invalid')).toBe('true');
    expect(dialog().querySelector('.sm-banner')).toBeNull();
    expect(rows()).toHaveLength(2);
  });

  it('shows years out of range under the stepper', async () => {
    vi.mocked(registerDegree).mockRejectedValue({
      code: 'VALIDATION_FAILED', fieldErrors: [{ field: 'curricularYears', code: 'MAX', params: { value: 6 } }],
    });
    renderPage();
    await submit('Test Medicine');

    expect(await within(dialog()).findByText('The maximum is 6.')).toBeTruthy();
    expect(within(dialog()).getByRole('spinbutton', { name: 'Curricular years' }).getAttribute('aria-invalid')).toBe('true');
  });

  it('closes without registering when cancelled', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New degree programme' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog', { name: 'New degree programme' })).toBeNull();
    expect(registerDegree).not.toHaveBeenCalled();
  });
});
