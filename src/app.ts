import type { AttemptRecord, UtmParams } from './api/types.ts';
import { GameMachine } from './state/gameMachine.ts';
import type { GameState } from './state/types.ts';
import { resolveTimingConfig } from './utils/timing.ts';

const signalLightCount = 5;

const utmParamMap = {
  fbclid: 'fbclid',
  gclid: 'gclid',
  utm_campaign: 'utmCampaign',
  utm_content: 'utmContent',
  utm_id: 'utmId',
  utm_medium: 'utmMedium',
  utm_source: 'utmSource',
  utm_term: 'utmTerm',
} as const satisfies Record<string, keyof UtmParams>;

type ActionButtonConfig = {
  copy: string;
  disabled: boolean;
  label: string;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function extractUtmParams(searchParams: URLSearchParams): UtmParams {
  const params: UtmParams = {};

  for (const [searchKey, objectKey] of Object.entries(utmParamMap)) {
    const value = searchParams.get(searchKey);

    if (value) {
      params[objectKey] = value;
    }
  }

  return params;
}

function getTone(state: GameState): string {
  if (state.score) {
    return state.score.tone;
  }

  if (state.phase === 'go') {
    return 'success';
  }

  if (state.phase === 'sequence') {
    return 'warm';
  }

  return 'neutral';
}

function getSignalStatus(state: GameState): { copy: string; label: string } {
  if (state.phase === 'intro') {
    return {
      copy: 'Wait for GO, then hit the launch zone the instant it appears.',
      label: 'Tap to arm',
    };
  }

  if (state.phase === 'sequence') {
    return {
      copy: 'Five lights. Random release. Any early move is a false start.',
      label: 'Hold steady',
    };
  }

  if (state.phase === 'go') {
    return {
      copy: 'Timing is live right now. Fire immediately.',
      label: 'GO',
    };
  }

  return {
    copy: state.score?.detail ?? 'Result locked in. Run it again or unlock the extra mock data.',
    label: state.score?.label ?? 'Result ready',
  };
}

function getPrimaryAction(state: GameState): ActionButtonConfig {
  if (state.phase === 'intro') {
    return {
      copy: 'Wait for GO, then tap as fast as you can.',
      disabled: false,
      label: 'Tap to start',
    };
  }

  if (state.phase === 'sequence') {
    return {
      copy: 'Stay off the trigger until the gantry clears.',
      disabled: false,
      label: 'Hold',
    };
  }

  if (state.phase === 'go') {
    return {
      copy: 'This press is your reaction time.',
      disabled: false,
      label: 'Launch',
    };
  }

  return {
    copy: state.leadForm.status === 'submitting' ? 'Unlocking extra results now.' : 'Reset the gantry and go again instantly.',
    disabled: state.leadForm.status === 'submitting',
    label: 'Run again',
  };
}

function renderLights(state: GameState): string {
  const lightLabel =
    state.phase === 'go'
      ? 'GO signal is live.'
      : `${Math.min(state.litLights, signalLightCount)} of ${signalLightCount} start lights are illuminated.`;

  return `
    <div class="signal-rig" role="img" aria-label="${escapeHtml(lightLabel)}">
      <div class="signal-rig__lights">
        ${Array.from({ length: signalLightCount }, (_, index) => {
          const isOn = index < state.litLights;
          return `<span class="signal-light${isOn ? ' is-on' : ''}" aria-hidden="true"></span>`;
        }).join('')}
      </div>
      <div class="go-signal${state.phase === 'go' ? ' is-live' : ''}" data-testid="go-signal" ${state.phase === 'go' ? '' : 'hidden'}>
        GO
      </div>
    </div>
  `;
}

function renderHistoryItem(attempt: AttemptRecord): string {
  const value = attempt.falseStart ? 'False start' : `${Math.round(attempt.reactionMs ?? 0)} ms`;
  return `
    <li class="history-list__item${attempt.falseStart ? ' is-false-start' : ''}">
      <span class="history-list__value">${escapeHtml(value)}</span>
      <span class="history-list__meta">${escapeHtml(new Date(attempt.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}</span>
    </li>
  `;
}

function renderHistory(state: GameState): string {
  const historyMarkup =
    state.recentHistory.length > 0
      ? `<ol class="history-list">${state.recentHistory.map((attempt) => renderHistoryItem(attempt)).join('')}</ol>`
      : '<p class="history-empty">Your latest launches appear here for this browser session.</p>';

  return `
    <footer class="history-bar">
      <div class="history-bar__head">
        <p class="history-bar__eyebrow">Session history</p>
        <p class="history-bar__meta">${state.bestToday == null ? 'Set a first benchmark.' : `Best today ${Math.round(state.bestToday)} ms`}</p>
      </div>
      ${historyMarkup}
    </footer>
  `;
}

function renderLeadPanel(state: GameState): string {
  if (state.extendedResults) {
    return `
      <section class="unlock-panel is-unlocked" data-testid="extended-results">
        <p class="panel-eyebrow">Extended results</p>
        <h2 class="panel-title">Mock grid unlocked</h2>
        <dl class="extended-stats">
          <div class="extended-stats__item">
            <dt>Percentile</dt>
            <dd>${state.extendedResults.percentile}<span>th</span></dd>
          </div>
          <div class="extended-stats__item">
            <dt>Mock rank</dt>
            <dd>P${state.extendedResults.mockRank}</dd>
          </div>
          <div class="extended-stats__item">
            <dt>Prize entry</dt>
            <dd>${state.extendedResults.prizeEntry ? 'Confirmed' : 'Pending'}</dd>
          </div>
        </dl>
        <p class="unlock-note"><strong>${escapeHtml(state.extendedResults.statusLabel)}</strong>. ${escapeHtml(
          state.extendedResults.shortMessage,
        )}</p>
        <p class="privacy-note">Mock mode only: this is the seam for HubSpot, real ranking, and real prize-entry logic later.</p>
      </section>
    `;
  }

  return `
    <section class="unlock-panel" data-testid="locked-panel">
      <p class="panel-eyebrow">Extended results locked</p>
      <h2 class="panel-title">Unlock the mock grid sheet</h2>
      <p class="unlock-copy" data-testid="locked-copy">Enter your email to see your percentile, mock leaderboard rank, and prize entry status.</p>
      <form class="lead-form" data-role="lead-form" data-testid="lead-form" novalidate>
        <label class="lead-field">
          <span class="lead-field__label">Email</span>
          <input
            aria-describedby="privacy-note"
            autocomplete="email"
            class="lead-field__input"
            data-testid="email-input"
            inputmode="email"
            name="email"
            placeholder="driver@team.com"
            type="email"
            value="${escapeHtml(state.leadForm.email)}"
          />
        </label>
        ${
          state.leadForm.error
            ? `<p class="form-error" data-testid="email-error">${escapeHtml(state.leadForm.error)}</p>`
            : ''
        }
        <button class="secondary-cta" data-testid="submit-email" type="submit" ${state.leadForm.status === 'submitting' ? 'disabled' : ''}>
          ${state.leadForm.status === 'submitting' ? 'Unlocking...' : 'Unlock results'}
        </button>
      </form>
      <p class="privacy-note" id="privacy-note">Placeholder: submitting here would opt the player into event updates and prize comms.</p>
    </section>
  `;
}

function renderResultPanel(state: GameState): string {
  const reactionValue = state.attempt?.falseStart
    ? '<p class="reaction-callout is-false-start">False start</p>'
    : `<p class="reaction-callout" data-testid="reaction-value">${Math.round(state.attempt?.reactionMs ?? 0)} <span>ms</span></p>`;

  return `
    <section class="result-panel" data-testid="result-panel">
      <div class="result-panel__summary tone-${getTone(state)}">
        <p class="panel-eyebrow">${state.attempt?.falseStart ? 'Penalty' : 'Reaction time'}</p>
        ${reactionValue}
        <h2 class="panel-title">${escapeHtml(state.score?.label ?? 'Result')}</h2>
        <p class="result-copy">${escapeHtml(state.score?.detail ?? '')}</p>
      </div>
      ${renderLeadPanel(state)}
    </section>
  `;
}

function renderApp(state: GameState): string {
  const tone = getTone(state);
  const signalStatus = getSignalStatus(state);
  const primaryAction = getPrimaryAction(state);

  return `
    <div class="app-shell tone-${tone}" data-phase="${state.phase}">
      <header class="topbar">
        <div>
          <p class="topbar__brand">Gridlight Reaction</p>
          <p class="topbar__sub">Launch challenge for instant mobile traffic</p>
        </div>
        <div class="topbar__best">
          <span class="topbar__best-label">Best today</span>
          <strong class="topbar__best-value">${state.bestToday == null ? 'No mark' : `${Math.round(state.bestToday)} ms`}</strong>
        </div>
      </header>

      <main class="layout">
        <section class="signal-panel">
          <div class="signal-panel__frame">
            <div class="signal-panel__status">
              <span class="status-chip" data-testid="signal-status">${escapeHtml(signalStatus.label)}</span>
              <p class="signal-panel__copy">${escapeHtml(signalStatus.copy)}</p>
            </div>
            ${renderLights(state)}
            <button
              aria-label="${escapeHtml(primaryAction.label)}"
              class="primary-cta"
              data-action="primary"
              data-testid="primary-action"
              type="button"
              ${primaryAction.disabled ? 'disabled' : ''}
            >
              <span class="primary-cta__label">${escapeHtml(primaryAction.label)}</span>
              <span class="primary-cta__copy">${escapeHtml(primaryAction.copy)}</span>
            </button>
          </div>
        </section>

        ${state.phase === 'result' ? renderResultPanel(state) : ''}
      </main>

      ${renderHistory(state)}

      <p class="sr-only" aria-live="polite" data-testid="live-region">${escapeHtml(state.announcement)}</p>
    </div>
  `;
}

function findActionButton(target: EventTarget | null): HTMLButtonElement | null {
  if (!(target instanceof Element)) {
    return null;
  }

  return target.closest<HTMLButtonElement>('button[data-action]');
}

function focusInputIfNeeded(previous: GameState | null, next: GameState, root: HTMLElement): void {
  if (next.leadForm.status === 'error' && previous?.leadForm.status !== 'error') {
    root.querySelector<HTMLInputElement>('[data-testid="email-input"]')?.focus();
  }
}

export function mountApp(root: HTMLElement): () => void {
  const searchParams = new URLSearchParams(window.location.search);
  const machine = new GameMachine({
    timing: resolveTimingConfig(searchParams),
    utmParams: extractUtmParams(searchParams),
  });

  let previousState: GameState | null = null;

  const render = (state: GameState) => {
    root.innerHTML = renderApp(state);
    focusInputIfNeeded(previousState, state, root);
    previousState = state;
  };

  render(machine.getState());

  const unsubscribe = machine.subscribe(render);

  const handlePointerDown = (event: PointerEvent) => {
    const button = findActionButton(event.target);

    if (!button || button.disabled) {
      return;
    }

    event.preventDefault();
    machine.handlePrimaryAction();
  };

  const handleClick = (event: MouseEvent) => {
    const button = findActionButton(event.target);

    if (!button || button.disabled || event.detail !== 0) {
      return;
    }

    machine.handlePrimaryAction();
  };

  const handleInput = (event: Event) => {
    const target = event.target;

    if (!(target instanceof HTMLInputElement) || target.name !== 'email') {
      return;
    }

    machine.updateLeadEmail(target.value);
  };

  const handleSubmit = (event: Event) => {
    const target = event.target;

    if (!(target instanceof HTMLFormElement) || target.dataset.role !== 'lead-form') {
      return;
    }

    event.preventDefault();
    void machine.submitLead();
  };

  root.addEventListener('pointerdown', handlePointerDown);
  root.addEventListener('click', handleClick);
  root.addEventListener('input', handleInput);
  root.addEventListener('submit', handleSubmit);

  return () => {
    root.removeEventListener('pointerdown', handlePointerDown);
    root.removeEventListener('click', handleClick);
    root.removeEventListener('input', handleInput);
    root.removeEventListener('submit', handleSubmit);
    unsubscribe();
    machine.destroy();
  };
}
