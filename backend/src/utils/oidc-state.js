import { timingSafeEqual } from 'node:crypto';

const STATE_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function oidcStateCookieName(state) {
  return typeof state === 'string' && STATE_PATTERN.test(state)
    ? `oidc_state_${state}`
    : null;
}

export function readCookie(cookieHeader, name) {
  if (typeof cookieHeader !== 'string' || !name) return '';
  const prefix = `${name}=`;

  for (const segment of cookieHeader.split(';')) {
    const cookie = segment.trim();
    if (!cookie.startsWith(prefix)) continue;

    try {
      return decodeURIComponent(cookie.slice(prefix.length));
    } catch {
      return '';
    }
  }

  return '';
}

export function isOidcStateBound(queryState, cookieState) {
  if (typeof queryState !== 'string' || typeof cookieState !== 'string' || !queryState || !cookieState) {
    return false;
  }

  const expected = Buffer.from(queryState, 'utf8');
  const received = Buffer.from(cookieState, 'utf8');
  return expected.length === received.length && timingSafeEqual(expected, received);
}
