import { Component, Inject, OnDestroy, OnInit, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { Cart, CartLine, StoreService } from '../shared/services/store.service';
import { apiError } from '../shared/services/api.util';

@Component({
  selector: 'app-cart',
  templateUrl: './cart.component.html',
  styleUrls: ['./cart.component.scss'],
})
export class CartComponent implements OnInit, OnDestroy {
  subscription = new Subscription();
  cart: Cart = { items: [], subtotal: 0 };
  loading = true;
  busyLine: number | null = null;
  error = '';
  private readonly isBrowser: boolean;

  constructor(private store: StoreService, private router: Router, @Inject(PLATFORM_ID) platformId: object) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    this.subscription.add(this.store.cart.subscribe((c) => (this.cart = c)));
    if (!this.isBrowser) return;
    this.subscription.add(
      this.store.refreshCart().subscribe({
        next: () => (this.loading = false),
        error: (e) => { this.loading = false; this.error = apiError(e).message; },
      })
    );
  }

  shadeOf(line: CartLine): string | null {
    return this.store.shadeOf(line.product_id);
  }

  change(line: CartLine, delta: number): void {
    const q = line.quantity + delta;
    this.run(line.product_id, q <= 0 ? this.store.removeFromCart(line.product_id) : this.store.setQuantity(line.product_id, q));
  }

  remove(line: CartLine): void {
    this.run(line.product_id, this.store.removeFromCart(line.product_id));
  }

  emptyCart(): void {
    this.run(-1, this.store.clearCart());
  }

  checkout(): void {
    this.router.navigate(['/checkout']);
  }

  private run(id: number, call: ReturnType<StoreService['refreshCart']>): void {
    this.busyLine = id;
    this.error = '';
    this.subscription.add(
      call.subscribe({
        next: () => (this.busyLine = null),
        error: (e) => { this.busyLine = null; this.error = apiError(e).message; },
      })
    );
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }
}
