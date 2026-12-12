/**
 * Backend (Scan4Earn) configuration.
 *
 * pals-web is the storefront of ONE Scan4Earn Application ("Pals Paint Store", type ECOMMERCE). Every API call names
 * that Application with the X-Verification-App-Id header (added by AuthInterceptor).
 *
 * The API base is chosen by where the site runs, so no one has to flip a constant before a deploy:
 *   - served from localhost / 127.0.0.1  → the local Scan4Earn server (http://localhost:8080)
 *   - anywhere else (Netlify, palspaint.com, SSR on the server) → production
 */
export const API_PROD_ROOT = 'https://api.scan4earn.com';
export const API_LOCAL_ROOT = 'http://localhost:8080';

const runningLocally = (): boolean =>
  typeof window !== 'undefined' &&
  /^(localhost|127\.0\.0\.1)$/.test(window.location?.hostname || '');

export const API_ROOT = runningLocally() ? API_LOCAL_ROOT : API_PROD_ROOT;
export const ECOMMERCE_PATH = '/api/ecommerce/v1';
export const ACTIVE_BE = `${API_ROOT}${ECOMMERCE_PATH}`;

/** The Pals Paint Store Application id in Scan4Earn. */
export const VERIFICATION_APP_ID = '0d2ff2de-29cd-43ea-a3ce-f547056463d6';
/** Kept for older imports. */
export const BE_PROD_PATH = `${API_PROD_ROOT}${ECOMMERCE_PATH}`;

/** Where shopper enquiries go (contact form). */
export const CONTACT_EMAIL = 'palspaint923@gmail.com';
