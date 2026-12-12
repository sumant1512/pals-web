import { Component, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { Customer, ShopperAuthService } from '../shared/services/shopper-auth.service';

/** Account shell: who is signed in, sections, sign out. */
@Component({
  selector: 'app-account',
  template: `
    <div class="container account-page mb-5">
      <div class="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
        <div>
          <h1 class="page-title mb-0">My account</h1>
          <div class="text-muted small">{{ customer?.email || customer?.phone }}</div>
        </div>
        <button type="button" class="btn btn-outline-secondary btn-sm" (click)="logout()">Sign out</button>
      </div>
      <ul class="nav nav-tabs mb-4">
        <li class="nav-item"><a class="nav-link" routerLink="orders" routerLinkActive="active">Orders</a></li>
        <li class="nav-item"><a class="nav-link" routerLink="addresses" routerLinkActive="active">Addresses</a></li>
        <li class="nav-item"><a class="nav-link" routerLink="wishlist" routerLinkActive="active">Wishlist</a></li>
      </ul>
      <router-outlet></router-outlet>
    </div>
  `,
  styles: ['.account-page{margin-top:120px}.page-title{font-size:32px;font-weight:bold;color:#005192}'],
})
export class AccountComponent implements OnDestroy {
  customer: Customer | null = null;
  private sub: Subscription;

  constructor(private auth: ShopperAuthService, private router: Router) {
    this.sub = this.auth.customer.subscribe((c) => (this.customer = c));
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/']);
  }

  ngOnDestroy(): void { this.sub.unsubscribe(); }
}
