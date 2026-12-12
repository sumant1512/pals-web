import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ROOT } from 'src/app/shared/constants/config';

/** Health check of the Scan4Earn API. Shopper sign-in lives in ShopperAuthService. */
@Injectable({
  providedIn: 'root',
})
export class AuthenticationService {
  constructor(private httpClient: HttpClient) {}

  isBeActive(): Observable<any> {
    return this.httpClient.get(`${API_ROOT}/health`);
  }
}
