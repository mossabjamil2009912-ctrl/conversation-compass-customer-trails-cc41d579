/** Back off instead of retrying or fabricating measurements. */
export const DEYE_BACKOFF_MS = 10 * 60_000;
export function deyeRateLimited(status: number, message: unknown): boolean {
  return status === 429 || /too\s+many\s+requests|rate\s*limit/i.test(String(message ?? ""));
}
export function deyeRequestAllowed(nextAllowedAt: string | null, now: number): boolean {
  return nextAllowedAt == null || Date.parse(nextAllowedAt) <= now;
}