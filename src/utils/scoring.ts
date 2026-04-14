import type { ExtendedResultsResponse } from '../api/types.ts';
import { clamp, hashString } from './random.ts';

export type ScoreTone = 'neutral' | 'warm' | 'success' | 'danger';

export interface ScoreSummary {
  label: string;
  detail: string;
  tone: ScoreTone;
}

export function scoreAttempt(reactionMs: number | null, falseStart: boolean): ScoreSummary {
  if (falseStart) {
    return {
      detail: 'You moved before the lights dropped. Reset, settle, and try to leave on instinct instead.',
      label: 'False start',
      tone: 'danger',
    };
  }

  const value = reactionMs ?? 999;

  if (value <= 170) {
    return {
      detail: 'Elite launch timing. That is the kind of snap that feels front-row quick.',
      label: 'Lightning',
      tone: 'success',
    };
  }

  if (value <= 220) {
    return {
      detail: 'Fast hands and a clean release. You were on GO almost instantly.',
      label: 'Sharp',
      tone: 'success',
    };
  }

  if (value <= 280) {
    return {
      detail: 'Solid getaway. There is still a little time sitting in the launch if you want it.',
      label: 'Solid',
      tone: 'warm',
    };
  }

  if (value <= 340) {
    return {
      detail: 'You caught the signal, but a better first move will trim this down fast.',
      label: 'Late',
      tone: 'neutral',
    };
  }

  return {
    detail: 'You hesitated off the line. Reset, commit, and attack the next start.',
    label: 'Slow off the line',
    tone: 'neutral',
  };
}

export function formatReactionMs(reactionMs: number | null): string {
  if (reactionMs == null) {
    return 'False start';
  }

  return `${Math.round(reactionMs)} ms`;
}

export function deriveExtendedResults(input: {
  attemptId: string;
  falseStart: boolean;
  reactionMs: number | null;
}): ExtendedResultsResponse {
  const seed = hashString(`${input.attemptId}:${input.reactionMs ?? 'false-start'}:${input.falseStart ? '1' : '0'}`);
  const jitter = (seed % 1_000) / 1_000;
  const status = scoreAttempt(input.reactionMs, input.falseStart);

  if (input.falseStart) {
    return {
      mockRank: 960 + (seed % 61),
      percentile: 2 + Math.round(jitter * 6),
      prizeEntry: true,
      shortMessage: 'False start on the sheet, but your mock prize entry is still logged for the experience.',
      statusLabel: 'Jumped the gantry',
    };
  }

  const reactionMs = clamp(input.reactionMs ?? 420, 120, 420);
  const speedScore = 1 - (reactionMs - 120) / 300;
  const percentile = clamp(Math.round(38 + speedScore * 58 + jitter * 4 - 2), 12, 99);
  const mockRank = Math.max(7, Math.round((101 - percentile) * 16 + (1 - speedScore) * 120 + jitter * 11));

  let shortMessage = 'You have pace to find. A calmer reset should move you up the board.';

  if (percentile >= 92) {
    shortMessage = 'Top-tier release. That would put you near the sharp end of this mock grid.';
  } else if (percentile >= 80) {
    shortMessage = 'Strong launch. You are sitting comfortably inside the quick group.';
  } else if (percentile >= 65) {
    shortMessage = 'Clean enough for the middle of the pack. Another run could lift you fast.';
  }

  return {
    mockRank,
    percentile,
    prizeEntry: true,
    shortMessage,
    statusLabel: status.label,
  };
}
