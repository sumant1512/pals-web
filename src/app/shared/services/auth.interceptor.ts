import { Injectable, Injector } from '@angular/core';
import { HttpRequest, HttpHandler, HttpEvent, HttpInterceptor, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { API_ROOT, VERIFICATION_APP_ID } from '../constants/config';
import { ShopperAuthService } from './shopper-auth.service';

/**
 * Adds the store's Application id (and the shopper's session, when signed in) to calls to the Scan4Earn API only —
 * never to the site's own assets (i18n, mock JSON) or third-party URLs. A 401 from the API means the session is no
 * longer valid: it is cleared so the UI shows the shopper as signed out.
 */
@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  constructor(private injector: Injector) {}

  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (!request.url.startsWith(API_ROOT)) return next.handle(request);
    const auth = this.injector.get(ShopperAuthService);   // lazy: the auth service itself uses HttpClient
    const headers: Record<string, string> = { 'X-Verification-App-Id': VERIFICATION_APP_ID };
    const token = auth.token;
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return next.handle(request.clone({ setHeaders: headers })).pipe(
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401 && token) auth.clear();
        return throwError(() => error);
      })
    );
  }
}
