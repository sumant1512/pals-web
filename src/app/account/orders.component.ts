import { Component, OnInit } from '@angular/core';
import { OrderSummary, StoreService } from '../shared/services/store.service';
import { apiError } from '../shared/services/api.util';

@Component({
  selector: 'app-orders',
  template: `
    <div *ngIf="loading" class="text-center py-4"><span class="spinner-border" aria-label="Loading"></span></div>
    <div *ngIf="error" class="alert alert-danger">{{ error }}</div>
    <div *ngIf="!loading && !orders.length && !error" class="text-center py-5">
      <p class="text-muted">You have not placed any orders yet.</p>
      <a routerLink="/products" class="btn btn-primary">Start shopping</a>
    </div>
    <div class="list-group" *ngIf="orders.length">
      <a *ngFor="let o of orders" class="list-group-item list-group-item-action d-flex flex-wrap justify-content-between align-items-center gap-2" [routerLink]="[o.id]">
        <div>
          <div class="fw-semibold">{{ o.order_number }}</div>
          <div class="small text-muted">{{ o.placed_at | date : 'd MMM y, h:mm a' }}</div>
        </div>
        <div class="d-flex gap-2 align-items-center">
          <span class="badge" [ngClass]="o.status | orderStatus : 'class'">{{ o.status | orderStatus }}</span>
          <span class="badge" [ngClass]="o.payment_status | orderStatus : 'class'">{{ o.payment_status | orderStatus : 'payment' }}</span>
          <strong>₹ {{ o.total_amount | number : '1.0-2' }}</strong>
        </div>
      </a>
    </div>
    <div *ngIf="totalPages > 1" class="d-flex justify-content-center gap-2 mt-3">
      <button class="btn btn-outline-secondary btn-sm" [disabled]="page <= 1" (click)="load(page - 1)">Previous</button>
      <span class="small align-self-center">Page {{ page }} of {{ totalPages }}</span>
      <button class="btn btn-outline-secondary btn-sm" [disabled]="page >= totalPages" (click)="load(page + 1)">Next</button>
    </div>
  `,
})
export class OrdersComponent implements OnInit {
  orders: OrderSummary[] = [];
  loading = true;
  error = '';
  page = 1;
  totalPages = 1;

  constructor(private store: StoreService) {}

  ngOnInit(): void { if (typeof window !== 'undefined') this.load(1); }

  load(page: number): void {
    this.loading = true;
    this.store.orders(page).subscribe({
      next: (r) => { this.loading = false; this.orders = r.orders; this.page = r.pagination.page; this.totalPages = r.pagination.totalPages || 1; },
      error: (e) => { this.loading = false; this.error = apiError(e).message; },
    });
  }
}
