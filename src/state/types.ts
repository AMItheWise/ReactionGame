import type { AttemptRecord, ExtendedResultsResponse, LeadSubmissionResponse, UtmParams } from '../api/types.ts';
import type { ScoreSummary } from '../utils/scoring.ts';

export type GamePhase = 'intro' | 'sequence' | 'go' | 'result';
export type LeadFormStatus = 'idle' | 'submitting' | 'error' | 'success';

export interface LeadFormState {
  email: string;
  status: LeadFormStatus;
  error: string | null;
  response: LeadSubmissionResponse | null;
}

export interface GameState {
  phase: GamePhase;
  litLights: number;
  attempt: AttemptRecord | null;
  score: ScoreSummary | null;
  extendedResults: ExtendedResultsResponse | null;
  leadForm: LeadFormState;
  announcement: string;
  recentHistory: AttemptRecord[];
  bestToday: number | null;
  utmParams: UtmParams;
}
