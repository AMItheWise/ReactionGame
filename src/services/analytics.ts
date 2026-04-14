type AnalyticsPayload = Record<string, unknown> | undefined;

function logEvent(eventName: string, payload?: AnalyticsPayload): void {
  if (import.meta.env.DEV) {
    console.info(`[analytics] ${eventName}`, payload ?? {});
  }
}

export const analytics = {
  trackFalseStart(payload?: AnalyticsPayload): void {
    logEvent('false_start', payload);
  },
  trackGameStarted(payload?: AnalyticsPayload): void {
    logEvent('game_started', payload);
  },
  trackLeadSubmitted(payload?: AnalyticsPayload): void {
    logEvent('lead_submitted', payload);
  },
  trackReactionRecorded(payload?: AnalyticsPayload): void {
    logEvent('reaction_recorded', payload);
  },
  trackReplay(payload?: AnalyticsPayload): void {
    logEvent('replay', payload);
  },
};
