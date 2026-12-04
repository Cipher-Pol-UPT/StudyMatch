import type { CoinBalanceData, MissionProgressData } from '../types/missions';
import { request } from './client';

export async function getMyMissions() {
  const [missions, balance] = await Promise.all([
    request<MissionProgressData[]>('GET', '/students/me/missions'),
    request<CoinBalanceData>('GET', '/students/me/coins'),
  ]);
  return { missions, balance: balance.balance };
}
