import { randomInt } from './random.ts';

export interface TimingConfig {
  lightCount: number;
  lightLeadInMs: number;
  lightStepMs: number;
  holdMinMs: number;
  holdMaxMs: number;
}

const defaultTiming: TimingConfig = {
  holdMaxMs: 2_360,
  holdMinMs: 360,
  lightCount: 5,
  lightLeadInMs: 120,
  lightStepMs: 180,
};

const e2eTiming: TimingConfig = {
  holdMaxMs: 360,
  holdMinMs: 120,
  lightCount: 5,
  lightLeadInMs: 60,
  lightStepMs: 90,
};

export function resolveTimingConfig(searchParams: URLSearchParams): TimingConfig {
  return searchParams.get('e2e') === '1' ? e2eTiming : defaultTiming;
}

export function buildSequencePlan(config: TimingConfig): { goDelayMs: number; lightCueTimes: number[] } {
  const lightCueTimes = Array.from({ length: config.lightCount }, (_, index) => {
    return config.lightLeadInMs + index * config.lightStepMs;
  });

  const goDelayMs = lightCueTimes[lightCueTimes.length - 1] + randomInt(config.holdMinMs, config.holdMaxMs);

  return { goDelayMs, lightCueTimes };
}
