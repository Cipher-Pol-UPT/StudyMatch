import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDegrees, renameDegree } from '../src/api/degrees';
import i18n from '../src/i18n';
import { StaffDegreesPage } from '../src/pages/staff/StaffDegreesPage';
import { StudyMatchProvider } from '../src/studymatch-ui';

vi.mock('../src/api/degrees', () => ({
  getDegrees: vi.fn(),
  registerDegree: vi.fn(),
  renameDegree: vi.fn(),
}));

const degrees = [{ id: 2, name: 'Test Informatics', curricularYears: 3 }, { id: 1, name: 'Test Architecture', curricularYears: 5 }];
const dialog = () => screen.getByRole('dialog', { name: 'Rename degree programme' });
const names = () => screen.getAllByRole('row').slice(1).map(row => row.querySelector('td')?.textContent);

function renderPage() {
  render(<StudyMatchProvider><StaffDegreesPage /></StudyMatchProvider>);
}

async function rename(from: string, to: string) {
  fireEvent.click(await screen.findByRole('button', { name: `Rename ${from}` }));
  fireEvent.change(within(dialog()).getByLabelText('Name'), { target: { value: to } });
  fireEvent.click(within(dialog()).getByRole('button', { name: 'Save' }));
}

afterEach(() => {
  cleanup();
  vi.mocked(renameDegree).mockReset();
});
beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.mocked(getDegrees).mockResolvedValue(degrees);
});

describe('rename degree', () => {
  it('opens with the current name and its years locked', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Rename Test Architecture' }));
    expect((within(dialog()).getByLabelText('Name') as HTMLInputElement).value).toBe('Test Architecture');
    const years = within(dialog()).getByRole('spinbutton', { name: 'Curricular years' });
    expect(years.getAttribute('aria-valuenow')).toBe('5');
    expect(years.getAttribute('aria-disabled')).toBe('true');
    expect((within(dialog()).getByRole('button', { name: 'Increase' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('sends only the trimmed name, then shows the new name in order and confirms it', async () => {
    vi.mocked(renameDegree).mockResolvedValue({ id: 1, name: 'Test Urbanism', curricularYears: 5 });
    renderPage();
    await rename('Test Architecture', '  Test Urbanism ');

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Rename degree programme' })).toBeNull());
    expect(renameDegree).toHaveBeenCalledWith(1, { name: 'Test Urbanism' });
    expect(names()).toEqual(['Test Informatics', 'Test Urbanism']);
    expect(await screen.findByText('Degree programme renamed to Test Urbanism.')).toBeTruthy();
  });

  it('shows a taken name under the name field and keeps the dialog open', async () => {
    vi.mocked(renameDegree).mockRejectedValue({ code: 'DEGREE_ALREADY_EXISTS' });
    renderPage();
    await rename('Test Architecture', 'Test Informatics');

    expect(await within(dialog()).findByText('A degree with this name already exists.')).toBeTruthy();
    expect(within(dialog()).getByLabelText('Name').getAttribute('aria-invalid')).toBe('true');
    expect(dialog().querySelector('.sm-banner')).toBeNull();
    expect(names()).toEqual(['Test Architecture', 'Test Informatics']);
  });

  it('starts from the other programme after renaming one and opening another', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Rename Test Architecture' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rename Test Informatics' }));

    expect((within(dialog()).getByLabelText('Name') as HTMLInputElement).value).toBe('Test Informatics');
    expect(within(dialog()).getByRole('spinbutton', { name: 'Curricular years' }).getAttribute('aria-valuenow')).toBe('3');
  });

  it('closes without renaming when cancelled', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Rename Test Architecture' }));
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Rename degree programme' })).toBeNull());
    expect(renameDegree).not.toHaveBeenCalled();
  });
});
