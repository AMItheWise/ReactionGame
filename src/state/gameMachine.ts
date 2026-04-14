import type { AttemptRecord, DeviceInfo, UtmParams } from '../api/types.ts';
import { analytics } from '../services/analytics.ts';
import { submitLead } from '../services/leadCapture.ts';
import { fetchExtendedResults } from '../services/results.ts';
import { createAttemptId } from '../utils/random.ts';
import { scoreAttempt } from '../utils/scoring.ts';
import {
  getBestToday,
  getLastAttemptState,
  getSessionHistory,
  saveLastAttemptState,
  updateBestToday,
  upsertSessionAttempt,
} from '../utils/storage.ts';
import { buildSequencePlan, type TimingConfig } from '../utils/timing.ts';
import { isValidEmail, normalizeEmail } from '../utils/validation.ts';
import type { GameState, LeadFormState } from './types.ts';

interface GameMachineOptions {
  timing: TimingConfig;
  utmParams: UtmParams;
}

type Listener = (state: GameState) => void;

function createLeadFormState(email = ''): LeadFormState {
  return {
    email,
    error: null,
    response: null,
    status: 'idle',
  };
}

function collectDeviceInfo(): DeviceInfo {
  return {
    language: navigator.language,
    platform: navigator.platform || 'unknown',
    userAgent: navigator.userAgent,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
  };
}

export class GameMachine {
  private readonly listeners = new Set<Listener>();
  private readonly timing: TimingConfig;
  private readonly utmParams: UtmParams;
  private goPerformanceMark: number | null = null;
  private state: GameState;
  private timers = new Set<number>();

  constructor(options: GameMachineOptions) {
    this.timing = options.timing;
    this.utmParams = options.utmParams;

    const restored = getLastAttemptState();

    this.state = {
      announcement: restored ? 'Previous result restored.' : 'Wait for GO, then tap as fast as you can.',
      attempt: restored?.attempt ?? null,
      bestToday: getBestToday(),
      extendedResults: restored?.extendedResults ?? null,
      leadForm: restored ? this.restoreLeadForm(restored.attempt.submittedEmail, restored.leadSubmission !== null) : createLeadFormState(),
      litLights: 0,
      phase: restored ? 'result' : 'intro',
      recentHistory: getSessionHistory(),
      score: restored ? scoreAttempt(restored.attempt.reactionMs, restored.attempt.falseStart) : null,
      utmParams: options.utmParams,
    };
  }

  destroy(): void {
    this.clearTimers();
    this.listeners.clear();
  }

  getState(): GameState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  handlePrimaryAction(): void {
    switch (this.state.phase) {
      case 'intro':
        this.startGame();
        return;
      case 'sequence':
        this.recordFalseStart();
        return;
      case 'go':
        this.recordReaction();
        return;
      case 'result':
        if (this.state.leadForm.status !== 'submitting') {
          this.replay();
        }
        return;
    }
  }

  updateLeadEmail(email: string): void {
    if (this.state.leadForm.status === 'success') {
      return;
    }

    const shouldEmit = this.state.leadForm.error !== null || this.state.leadForm.status === 'error';
    this.state = {
      ...this.state,
      leadForm: {
        ...this.state.leadForm,
        email,
        error: null,
        status: this.state.leadForm.status === 'error' ? 'idle' : this.state.leadForm.status,
      },
    };

    if (shouldEmit) {
      this.emit();
    }
  }

  async submitLead(): Promise<void> {
    const attempt = this.state.attempt;

    if (!attempt || this.state.phase !== 'result' || this.state.leadForm.status === 'submitting' || this.state.extendedResults) {
      return;
    }

    const email = normalizeEmail(this.state.leadForm.email);

    if (!isValidEmail(email)) {
      this.setLeadError('Enter a valid email address to unlock the extended results.', email);
      return;
    }

    this.setState({
      announcement: 'Unlocking extended results.',
      leadForm: {
        email,
        error: null,
        response: null,
        status: 'submitting',
      },
    });

    try {
      const leadResponse = await submitLead({
        attemptId: attempt.attemptId,
        bestLocalScore: this.state.bestToday,
        email,
        falseStart: attempt.falseStart,
        reactionMs: attempt.reactionMs,
        utmParams: attempt.utmParams,
      });

      const extendedResults = await fetchExtendedResults({
        attemptId: attempt.attemptId,
        falseStart: attempt.falseStart,
        reactionMs: attempt.reactionMs,
        unlockToken: leadResponse.unlockToken,
      });

      const updatedAttempt: AttemptRecord = {
        ...attempt,
        submittedEmail: email,
      };

      const recentHistory = upsertSessionAttempt(updatedAttempt);
      saveLastAttemptState({
        attempt: updatedAttempt,
        extendedResults,
        leadSubmission: leadResponse,
      });

      this.setState({
        announcement: `Extended results unlocked. ${extendedResults.shortMessage}`,
        attempt: updatedAttempt,
        extendedResults,
        leadForm: {
          email,
          error: null,
          response: leadResponse,
          status: 'success',
        },
        recentHistory,
      });

      analytics.trackLeadSubmitted({
        attemptId: updatedAttempt.attemptId,
        falseStart: updatedAttempt.falseStart,
        reactionMs: updatedAttempt.reactionMs,
        utmParams: updatedAttempt.utmParams,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not unlock the extended results.';
      this.setLeadError(message, email);
    }
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  private restoreLeadForm(email: string | null, unlocked: boolean): LeadFormState {
    if (!email) {
      return createLeadFormState();
    }

    return {
      email,
      error: null,
      response: null,
      status: unlocked ? 'success' : 'idle',
    };
  }

  private setLeadError(message: string, email: string): void {
    this.setState({
      announcement: 'Lead capture needs a valid email before the extra results can unlock.',
      leadForm: {
        email,
        error: message,
        response: null,
        status: 'error',
      },
    });
  }

  private replay(): void {
    analytics.trackReplay({
      previousAttemptId: this.state.attempt?.attemptId ?? null,
    });
    this.startGame();
  }

  private startGame(): void {
    this.clearTimers();
    this.goPerformanceMark = null;

    const attempt: AttemptRecord = {
      attemptId: createAttemptId(),
      deviceInfo: collectDeviceInfo(),
      falseStart: false,
      goAt: null,
      reactedAt: null,
      reactionMs: null,
      startedAt: new Date().toISOString(),
      submittedEmail: null,
      utmParams: this.utmParams,
    };

    const sequencePlan = buildSequencePlan(this.timing);

    this.setState({
      announcement: 'Launch sequence armed. Hold steady until GO.',
      attempt,
      extendedResults: null,
      leadForm: createLeadFormState(),
      litLights: 0,
      phase: 'sequence',
      score: null,
    });

    analytics.trackGameStarted({
      attemptId: attempt.attemptId,
      utmParams: attempt.utmParams,
    });

    sequencePlan.lightCueTimes.forEach((delay, index) => {
      this.schedule(delay, () => {
        if (!this.isCurrentAttempt(attempt.attemptId, 'sequence')) {
          return;
        }

        const nextCount = index + 1;
        this.setState({
          announcement:
            nextCount === this.timing.lightCount ? 'All lights on. Stay ready.' : `Light ${nextCount} armed. Hold steady.`,
          litLights: nextCount,
        });
      });
    });

    this.schedule(sequencePlan.goDelayMs, () => {
      if (!this.isCurrentAttempt(attempt.attemptId, 'sequence')) {
        return;
      }

      this.goPerformanceMark = performance.now();
      this.setState({
        announcement: 'GO. Tap now.',
        attempt: {
          ...attempt,
          goAt: new Date().toISOString(),
        },
        litLights: 0,
        phase: 'go',
      });
    });
  }

  private recordFalseStart(): void {
    if (!this.state.attempt) {
      return;
    }

    this.clearTimers();
    this.goPerformanceMark = null;

    const attempt: AttemptRecord = {
      ...this.state.attempt,
      falseStart: true,
      reactedAt: new Date().toISOString(),
      reactionMs: null,
    };

    const score = scoreAttempt(null, true);
    const recentHistory = upsertSessionAttempt(attempt);
    const bestToday = updateBestToday(null);

    saveLastAttemptState({
      attempt,
      extendedResults: null,
      leadSubmission: null,
    });

    this.setState({
      announcement: 'False start. You moved before GO.',
      attempt,
      bestToday,
      extendedResults: null,
      leadForm: createLeadFormState(),
      litLights: 0,
      phase: 'result',
      recentHistory,
      score,
    });

    analytics.trackFalseStart({
      attemptId: attempt.attemptId,
    });
  }

  private recordReaction(): void {
    if (!this.state.attempt || this.goPerformanceMark === null) {
      return;
    }

    this.clearTimers();

    const reactionMs = Math.max(0, Math.round(performance.now() - this.goPerformanceMark));
    const attempt: AttemptRecord = {
      ...this.state.attempt,
      reactedAt: new Date().toISOString(),
      reactionMs,
    };

    const score = scoreAttempt(reactionMs, false);
    const recentHistory = upsertSessionAttempt(attempt);
    const bestToday = updateBestToday(reactionMs);

    saveLastAttemptState({
      attempt,
      extendedResults: null,
      leadSubmission: null,
    });

    this.goPerformanceMark = null;

    this.setState({
      announcement: `${reactionMs} milliseconds. ${score.label}.`,
      attempt,
      bestToday,
      extendedResults: null,
      leadForm: createLeadFormState(),
      litLights: 0,
      phase: 'result',
      recentHistory,
      score,
    });

    analytics.trackReactionRecorded({
      attemptId: attempt.attemptId,
      label: score.label,
      reactionMs,
    });
  }

  private isCurrentAttempt(attemptId: string, phase: GameState['phase']): boolean {
    return this.state.phase === phase && this.state.attempt?.attemptId === attemptId;
  }

  private schedule(delay: number, callback: () => void): void {
    const timer = window.setTimeout(() => {
      this.timers.delete(timer);
      callback();
    }, delay);

    this.timers.add(timer);
  }

  private clearTimers(): void {
    for (const timer of this.timers) {
      window.clearTimeout(timer);
    }

    this.timers.clear();
  }

  private setState(patch: Partial<GameState>): void {
    this.state = {
      ...this.state,
      ...patch,
    };
    this.emit();
  }
}
