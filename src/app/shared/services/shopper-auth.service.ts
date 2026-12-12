import { HttpClient } from '@angular/common/http';
import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { ACTIVE_BE } from '../constants/config';
import { unwrap } from './api.util';

export interface Customer {
  id: string;
  email: string | null;
  phone: string | null;
  full_name: string | null;
}

export type Identifier = { email: string } | { phone: string };

const TOKEN_KEY = 'pals.session';
const REFRESH_WHEN_DAYS_LEFT = 7;

/**
 * Shopper sign-in (email or phone + OTP — the same call registers and logs in; no passwords anywhere).
 * The session token lives in localStorage (30-day session, renewed on start-up when it is close to expiry).
 * Never touches storage during server-side rendering.
 */
@Injectable({ providedIn: 'root' })
export class ShopperAuthService {
  private readonly isBrowser: boolean;
  private readonly customer$ = new BehaviorSubject<Customer | null>(null);
  private readonly loggedIn$ = new BehaviorSubject<boolean>(false);

  constructor(private http: HttpClient, @Inject(PLATFORM_ID) platformId: object) {
    this.isBrowser = isPlatformBrowser(platformId);
    if (this.isBrowser && this.token) {
      this.loggedIn$.next(true);
      // deferred: an HTTP call from inside this constructor would make the interceptor ask for this service while it is
      // still being constructed (Angular NG0200 circular dependency)
      setTimeout(() => this.restore());
    }
  }

  get token(): string | null {
    if (!this.isBrowser) return null;
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  }

  get isLoggedIn(): boolean { return !!this.token; }
  get loggedIn(): Observable<boolean> { return this.loggedIn$.asObservable(); }
  get customer(): Observable<Customer | null> { return this.customer$.asObservable(); }

  requestOtp(id: Identifier): Observable<{ channel: string; contact_masked: string; expires_in_seconds: number }> {
    return this.http.post(`${ACTIVE_BE}/auth/request-otp`, id).pipe(map(unwrap));
  }

  verifyOtp(id: Identifier, otp: string): Observable<{ is_new_customer: boolean }> {
    return this.http.post(`${ACTIVE_BE}/auth/verify-otp`, { ...id, otp }).pipe(
      map((b) => unwrap<any>(b)),
      tap((d) => this.setToken(d.session_token)),
      tap(() => this.loadMe().subscribe())
    );
  }

  loadMe(): Observable<Customer | null> {
    if (!this.token) return of(null);
    return this.http.get(`${ACTIVE_BE}/auth/me`).pipe(
      map((b) => unwrap<any>(b).customer as Customer),
      tap((c) => this.customer$.next(c)),
      catchError(() => of(null))
    );
  }

  logout(): void {
    if (this.token) this.http.post(`${ACTIVE_BE}/auth/logout`, {}).pipe(catchError(() => of(null))).subscribe();
    this.clear();
  }

  /** Called by the interceptor on a 401: the session is gone. */
  clear(): void {
    if (this.isBrowser) {
      try { localStorage.removeItem(TOKEN_KEY); } catch { /* storage blocked */ }
    }
    this.customer$.next(null);
    this.loggedIn$.next(false);
  }

  private setToken(token: string): void {
    if (this.isBrowser) {
      try { localStorage.setItem(TOKEN_KEY, token); } catch { /* storage blocked: session lasts this page only */ }
    }
    this.loggedIn$.next(true);
  }

  /** On start-up: load the account, and renew the session if it expires within a week (the old token is revoked). */
  private restore(): void {
    this.loadMe().subscribe();
    const exp = this.expiry(this.token);
    if (exp && exp - Date.now() < REFRESH_WHEN_DAYS_LEFT * 864e5) {
      this.http.post(`${ACTIVE_BE}/auth/refresh`, {}).pipe(catchError(() => of(null))).subscribe((b: any) => {
        const t = b && unwrap<any>(b)?.session_token;
        if (t) this.setToken(t);
      });
    }
  }

  private expiry(token: string | null): number | null {
    try {
      const part = String(token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(part)).exp * 1000;
    } catch { return null; }
  }
}
