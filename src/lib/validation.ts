const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UPI_ID_RE = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/;

export const MAX_MONEY = 10_000_000;
export const MAX_IMAGE_URL_LENGTH = 500;

/** Rounds currency values to 2 decimal places, avoiding binary floating-point drift. */
export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function isValidMoney(
  value: number,
  { min = 0, max = MAX_MONEY }: { min?: number; max?: number } = {},
): boolean {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

export function isValidUpiId(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length >= 3 && trimmed.length <= 120 && UPI_ID_RE.test(trimmed);
}

/** Allows empty (optional) or https:// URLs only, blocking javascript:/data:/http: schemes. */
export function isSafeImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.length > MAX_IMAGE_URL_LENGTH) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function isUuid(id: string): boolean {
  return UUID_RE.test(id);
}

export function sanitizeQuantity(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(9999, Math.floor(value));
}
