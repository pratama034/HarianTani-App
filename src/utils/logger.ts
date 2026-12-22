/**
 * Logger utilitas yang aman untuk lingkungan production (Week 14 — Security & Release Audit).
 * Log diagnostik dan payload hanya dicetak saat mode development atau EXPO_PUBLIC_DEBUG_MODE === 'true'.
 */

export const isDebugEnabled = (): boolean =>
  __DEV__ || process.env.EXPO_PUBLIC_DEBUG_MODE === 'true';

export function devLog(message: string, ...args: unknown[]): void {
  if (isDebugEnabled()) {
    console.log(message, ...args);
  }
}

export function devWarn(message: string, ...args: unknown[]): void {
  if (isDebugEnabled()) {
    console.warn(message, ...args);
  }
}

export function devError(message: string, ...args: unknown[]): void {
  if (isDebugEnabled()) {
    console.error(message, ...args);
  }
}
