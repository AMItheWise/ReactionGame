export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function createAttemptId(): string {
  const uuid = globalThis.crypto?.randomUUID?.();

  if (uuid) {
    return uuid;
  }

  return `attempt_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;
}

export function hashString(input: string): number {
  let hash = 2_169_136_261;

  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }

  return hash >>> 0;
}
