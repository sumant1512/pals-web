import { Component, OnInit } from '@angular/core';
import { StoreService } from '../shared/services/store.service';
import { apiError } from '../shared/services/api.util';

@Component({
  selector: 'app-wishlist',
  template: `
    <div *ngIf="error" class="alert alert-danger">{{ error }}</div>
    <div *ngIf="message" class="alert alert-success">{{ message }} <a routerLink="/cart">View cart</a></div>
    <div *ngIf="!loading && !items.length" class="text-center py-5 text-muted">Nothing saved yet — tap ♡ Save on a product.</div>
    <div class="row g-3">
      <div *ngFor="let i of items" class="col-md-6 col-lg-4">
        <div class="card h-100"><div class="card-body d-flex gap-3">
          <img *ngIf="i.thumbnail_url" [src]="i.thumbnail_url" width="64" height="64" alt="" class="rounded" />
          <div class="flex-grow-1">
            <div class="fw-semibold">{{ i.product_name }}</div>
            <div class="small">₹ {{ i.price | number : '1.0-2' }}</div>
            <div class="mt-2 d-flex gap-3">
              <button class="btn btn-primary btn-sm" [disabled]="!i.is_active || i.stock_status === 'out_of_stock'" (click)="toCart(i.product_id)">Add to cart</button>
              <button class="btn btn-link btn-sm text-danger p-0" (click)="remove(i.product_id)">Remove</button>
            </div>
          </div>
        </div></div>
      </div>
    </div>
  `,
})
export class WishlistComponent implements OnInit {
  items: Array<{ product_id: number; product_name: string; price: string; thumbnail_url: string | null; stock_status: string; is_active: boolean }> = [];
  loading = true;
  error = '';
  message = '';

  constructor(private store: StoreService) {}

  ngOnInit(): void { if (typeof window !== 'undefined') this.load(); }

  load(): void {
    this.store.wishlist().subscribe({
      next: (i) => { this.loading = false; this.items = i; },
      error: (e) => { this.loading = false; this.error = apiError(e).message; },
    });
  }

  toCart(id: number): void {
    this.store.addToCart(id, 1).subscribe({ next: () => (this.message = 'Added to your cart.'), error: (e) => (this.error = apiError(e).message) });
  }

  remove(id: number): void {
    this.store.removeFromWishlist(id).subscribe({ next: () => this.load(), error: (e) => (this.error = apiError(e).message) });
  }
}
