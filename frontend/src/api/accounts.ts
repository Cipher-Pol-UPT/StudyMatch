import type { AccountSummaryData, BlockedAccountData, BlockImpactData, CreatedAccount } from '../types/accounts';
import type { CreateAccountInput } from '../types/forms';
import type { PageData } from '../types/studentDirectory';
import { request } from './client';

export function createAccount(account: CreateAccountInput): Promise<CreatedAccount> {
  return request<CreatedAccount>('POST', '/users/', account);
}

// every role, by name, institutional email or number, 20 per page (#25)
export const getAccounts = (query: string) => request<PageData<AccountSummaryData>>('GET', `/users/?${query}`);
export const getBlockImpact = (number: number) => request<BlockImpactData>('GET', `/users/${number}/block-impact`);
export const blockAccount = (number: number, reason: string) =>
  request<BlockedAccountData>('PUT', `/users/${number}/block`, { reason });
export const unblockAccount = (number: number) => request<AccountSummaryData>('PUT', `/users/${number}/unblock`);
