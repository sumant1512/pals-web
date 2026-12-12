import { HttpErrorResponse } from '@angular/common/http';

/**
 * Scan4Earn responses are `{ status: true, data: <payload> }`; most storefront handlers nest once more
 * (`data.data`). `unwrap` returns the payload either way.
 */
export function unwrap<T = any>(body: any): T {
  const d = body?.data;
  return (d && typeof d === 'object' && 'data' in d && Object.keys(d).length === 1 ? d.data : d) as T;
}

export interface ApiError {
  status: number;
  code: string | null;
  message: string;
  details?: any;
}

/** One shape for the backend's several error envelopes. */
export function apiError(err: unknown): ApiError {
  if (!(err instanceof HttpErrorResponse)) {
    return { status: 0, code: null, message: 'Something went wrong. Please try again.' };
  }
  if (err.status === 0) {
    return { status: 0, code: 'NETWORK', message: 'Cannot reach the store right now. Check your connection and try again.' };
  }
  const b: any = err.error || {};
  const e = typeof b.error === 'object' && b.error ? b.error : null;
  const code = e?.code || b.code || (typeof b.error === 'string' ? b.error : null) || null;
  const message =
    e?.message || b.message || (typeof b.error === 'string' ? b.error : null) || FRIENDLY[err.status] || 'Something went wrong.';
  return { status: err.status, code, message: FRIENDLY_CODES[code as string] || message, details: e?.details ?? b.details };
}

const FRIENDLY: Record<number, string> = {
  401: 'Please sign in again.',
  429: 'Too many attempts — please wait a moment and try again.',
  503: 'The store is temporarily unavailable. Please try again later.',
};

const FRIENDLY_CODES: Record<string, string> = {
  INVALID_OTP: 'That code is not correct. Please check it and try again.',
  OTP_EXPIRED: 'That code has expired. Please request a new one.',
  OTP_MAX_ATTEMPTS: 'Too many wrong codes. Please request a new one.',
  OTP_RATE_LIMITED: 'Too many codes requested. Please wait a few minutes and try again.',
  APPLICATION_TEMPORARILY_UNAVAILABLE: 'The store is temporarily unavailable. Please try again later.',
  CHECKOUT_UNAVAILABLE: 'Online ordering is not available right now. Please contact us to order.',
  PAYMENT_ACCOUNT_NOT_VERIFIED: 'Online payment is not available right now. Please choose another payment method.',
  COD_NOT_AVAILABLE: 'Cash on delivery is not available for this store.',
};
