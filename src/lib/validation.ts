import { VALIDATION_LIMITS } from '../types/connectly';

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@+/, '');
}

export function validateUsername(raw: string): string | null {
  const clean = normalizeUsername(raw);
  if (clean.length < VALIDATION_LIMITS.USERNAME_MIN) {
    return `Username must be at least ${VALIDATION_LIMITS.USERNAME_MIN} characters.`;
  }
  if (clean.length > VALIDATION_LIMITS.USERNAME_MAX) {
    return `Username must be ${VALIDATION_LIMITS.USERNAME_MAX} characters or fewer.`;
  }
  if (!VALIDATION_LIMITS.USERNAME_PATTERN.test(clean)) {
    return 'Use only lowercase letters, numbers, and underscores.';
  }
  return null;
}

export function validateDisplayName(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length < VALIDATION_LIMITS.DISPLAY_NAME_MIN) {
    return 'Display name is required.';
  }
  if (trimmed.length > VALIDATION_LIMITS.DISPLAY_NAME_MAX) {
    return `Display name must be ${VALIDATION_LIMITS.DISPLAY_NAME_MAX} characters or fewer.`;
  }
  return null;
}

export function clampString(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function sanitizeUrl(raw: string, max: number): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.toString().slice(0, max);
  } catch {
    return '';
  }
}

export function isValidOptionalUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return sanitizeUrl(trimmed, 500).length > 0;
}

export function validateEmailFormat(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) && trimmed.length <= VALIDATION_LIMITS.EMAIL_MAX;
}

export function formatRelativeDate(date: Date | null): string {
  if (!date) return 'Not recorded';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTimeAgo(date: Date | null): string {
  if (!date) return 'Just now';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function extractHashtags(text: string, max = 10): string[] {
  const matches = text.match(/#[a-zA-Z0-9_]{1,40}/g) || [];
  const unique = Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase())));
  return unique.slice(0, max);
}

export function parseStructuredError(err: unknown): { message: string; isPermissionError: boolean; isQuota: boolean } {
  const raw = err instanceof Error ? err.message : String(err);
  let inner = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed && typeof parsed.error === 'string') {
      inner = parsed.error;
    }
  } catch {
    // Plain error message
  }
  const lower = inner.toLowerCase();
  return {
    message: inner,
    isPermissionError: lower.includes('permission') || lower.includes('insufficient'),
    isQuota: lower.includes('quota exceeded') || lower.includes('resource-exhausted'),
  };
}
