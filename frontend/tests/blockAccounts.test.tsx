import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blockAccount, getAccounts, getBlockImpact, unblockAccount } from '../src/api/accounts';
import i18n from '../src/i18n';
import { AccountsPage } from '../src/pages/accounts/AccountsPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { AccountSummaryData, BlockImpactData } from '../src/types/accounts';
import type { SubjectEditionData } from '../src/types/studentDirectory';

vi.mock('../src/api/accounts', () => ({
  createAccount: vi.fn(),
  getAccounts: vi.fn(),
  getBlockImpact: vi.fn(),
  blockAccount: vi.fn(),
  unblockAccount: vi.fn(),
}));

const ana: AccountSummaryData = { number: 1, name: 'Ana Admin', institutionalEmail: 'ana.admin@studymatch.com', role: 'ADMIN', accountStatus: 'ACTIVE' };
const rui: AccountSummaryData = { number: 3, name: 'Rui Teacher', institutionalEmail: 'rui.teacher@studymatch.com', role: 'TEACHER', accountStatus: 'ACTIVE' };
const eva: AccountSummaryData = { number: 50002, name: 'Eva Costa', institutionalEmail: '50002@students.studymatch.com', role: 'STUDENT', accountStatus: 'BLOCKED' };
const page = (content: AccountSummaryData[]) => ({ content, page: 0, size: 20, totalElements: content.length, totalPages: 1 });
const edition = (id: number, code: string, name: string): SubjectEditionData => ({ id, academicYear: 2096,
  subject: { id, code, name, ects: 6, category: { id: 1, name: 'Software' }, degrees: [], weeklySessions: [] }, teachers: [], classSections: ['T1'] });
const impact = (over: Partial<BlockImpactData> = {}): BlockImpactData =>
  ({ account: rui, upcomingStudyRooms: 2, pendingTutorApplications: 0, currentEditions: [], ...over });

const dialog = () => screen.getByRole('dialog');
const row = (name: string) => screen.getByRole('row', { name: new RegExp(name) });

function renderPage(path = '/accounts') {
  render(<StudyMatchProvider><MemoryRouter initialEntries={[path]}><AccountsPage /></MemoryRouter></StudyMatchProvider>);
}

async function openBlock() {
  fireEvent.click(await screen.findByRole('button', { name: 'Block Rui Teacher' }));
  await within(dialog()).findByText('Blocking this account:');
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.mocked(getAccounts).mockResolvedValue(page([ana, rui, eva]));
  vi.mocked(getBlockImpact).mockResolvedValue(impact());
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('accounts', () => {
  it('lists every role with its state, and an admin has no Block button', async () => {
    renderPage();

    expect(await screen.findByText('rui.teacher@studymatch.com')).toBeTruthy();
    expect(within(row('Eva Costa')).getByText('Blocked')).toBeTruthy();
    expect(within(row('Eva Costa')).getByRole('button', { name: 'Unblock Eva Costa' })).toBeTruthy();
    expect(within(row('Rui Teacher')).getByText('Active')).toBeTruthy();
    expect(within(row('Ana Admin')).queryByRole('button')).toBeNull();
  });

  it('searches by what was typed, kept in the address, and says so when nothing matches', async () => {
    vi.mocked(getAccounts).mockResolvedValue(page([]));
    renderPage('/accounts?search=nobody');

    expect(await screen.findByText('No accounts match these filters')).toBeTruthy();
    expect(getAccounts).toHaveBeenCalledWith('search=nobody&page=0');
    fireEvent.change(screen.getByLabelText('Search by name, number or email'), { target: { value: 'rui' } });
    fireEvent.change(screen.getByLabelText('Account status'), { target: { value: 'BLOCKED' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));

    await waitFor(() => expect(getAccounts).toHaveBeenLastCalledWith('search=rui&status=BLOCKED&page=0'));
  });

  it("blocks with a reason after showing what it cancels, then the row's pill and button change", async () => {
    vi.mocked(blockAccount).mockResolvedValue({ account: { ...rui, accountStatus: 'BLOCKED' }, cancelledStudyRooms: 2, cancelledTutorApplications: 0 });
    renderPage();
    await openBlock();

    expect(getBlockImpact).toHaveBeenCalledWith(3);
    expect(within(dialog()).getByText('cancels 2 upcoming StudyRooms')).toBeTruthy();
    expect(within(dialog()).getByText('cancels no tutor applications, there are none pending')).toBeTruthy();
    fireEvent.change(within(dialog()).getByLabelText(/Reason/), { target: { value: '  left the school  ' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Block' }));

    await waitFor(() => expect(blockAccount).toHaveBeenCalledWith(3, 'left the school'));
    expect(await screen.findByText('Rui Teacher is blocked.')).toBeTruthy();
    expect(within(row('Rui Teacher')).getByText('Blocked')).toBeTruthy();
    expect(within(row('Rui Teacher')).getByRole('button', { name: 'Unblock Rui Teacher' })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('warns about a teacher with subjects this year, and blocking still works', async () => {
    vi.mocked(getBlockImpact).mockResolvedValue(impact({ currentEditions: [edition(1, 'SQ', 'Software Quality'), edition(2, 'UX', 'UX Design')] }));
    vi.mocked(blockAccount).mockResolvedValue({ account: { ...rui, accountStatus: 'BLOCKED' }, cancelledStudyRooms: 0, cancelledTutorApplications: 0 });
    renderPage();
    await openBlock();

    expect(within(dialog()).getByText('Rui Teacher teaches 2 subjects this year')).toBeTruthy();
    expect(within(dialog()).getByText('SQ · Software Quality (2096/2097)')).toBeTruthy();
    expect(within(dialog()).getByText("They'll need another teacher. You can still block the account.")).toBeTruthy();
    fireEvent.change(within(dialog()).getByLabelText(/Reason/), { target: { value: 'retired' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Block' }));

    await waitFor(() => expect(blockAccount).toHaveBeenCalledWith(3, 'retired'));
  });

  it('a missing reason goes under the field and nothing is sent', async () => {
    renderPage();
    await openBlock();

    fireEvent.change(within(dialog()).getByLabelText(/Reason/), { target: { value: '   ' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Block' }));

    expect(await within(dialog()).findByText('Reason is required.')).toBeTruthy();
    expect(within(dialog()).getByLabelText(/Reason/).getAttribute('aria-invalid')).toBe('true');
    expect(blockAccount).not.toHaveBeenCalled();
  });

  it.each([
    ['ADMIN_CANNOT_BE_BLOCKED', 'Admin accounts cannot be blocked.'],
    ['ACCOUNT_ALREADY_BLOCKED', 'This account is already blocked.'],
  ])('%s from the block is a banner in the dialog', async (code, message) => {
    vi.mocked(blockAccount).mockRejectedValue({ code });
    renderPage();
    await openBlock();

    fireEvent.change(within(dialog()).getByLabelText(/Reason/), { target: { value: 'spam' } });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Block' }));

    expect(await within(dialog()).findByText(message)).toBeTruthy();
    expect(within(row('Rui Teacher')).getByText('Active')).toBeTruthy();
  });

  it('ACCOUNT_ALREADY_BLOCKED from the impact is a banner too, and Block stays off', async () => {
    vi.mocked(getBlockImpact).mockRejectedValue({ code: 'ACCOUNT_ALREADY_BLOCKED' });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Block Rui Teacher' }));

    expect(await within(dialog()).findByText('This account is already blocked.')).toBeTruthy();
    expect(within(dialog()).getByRole('button', { name: 'Block' }).hasAttribute('disabled')).toBe(true);
  });

  it("unblocks after a confirmation that says what isn't restored", async () => {
    vi.mocked(unblockAccount).mockResolvedValue({ ...eva, accountStatus: 'ACTIVE' });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Unblock Eva Costa' }));

    expect(within(dialog()).getByText('Unblock Eva Costa?')).toBeTruthy();
    expect(within(dialog()).getByText('The account can log in again. StudyRooms and tutor applications cancelled by the block stay cancelled.')).toBeTruthy();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Unblock' }));

    await waitFor(() => expect(unblockAccount).toHaveBeenCalledWith(50002));
    expect(await screen.findByText('Eva Costa can log in again.')).toBeTruthy();
    expect(within(row('Eva Costa')).getByText('Active')).toBeTruthy();
    expect(within(row('Eva Costa')).getByRole('button', { name: 'Block Eva Costa' })).toBeTruthy();
  });
});
