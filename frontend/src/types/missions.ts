import type { Mission, MissionCadence } from './enums';

export interface MissionProgressData {
  mission: Mission;
  cadence: MissionCadence;
  goal: number;
  progress: number;
  coins: number;
  completedAt: string | null;
  resetsAt: string | null;
}

export interface CoinBalanceData {
  balance: number;
}
