import { Component, Inject, OnDestroy, OnInit, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { Subscription, forkJoin } from 'rxjs';
import {
  Address, AddressInput, Cart, CheckoutOptions, OrderDetail, PaymentDescriptor, StoreService,
} from '../shared/services/store.service';
import { PaymentService } from '../shared/services/payment.service';
import { apiError } from '../shared/services/api.util';

/**
 * Checkout (FR-38..41): delivery address (saved or new), payment method (whatever the store accepts right now),
 * optional discount code, place order. Online payment opens the gateway's hosted checkout; the order is confirmed
 * only once the server has the gateway's signed confirmation — this page just waits for it.
 */
@Component({
  selector: 'app-checkout',
  templateUrl: './checkout.component.html',
  styleUrls: ['./checkout.component.scss'],
})
export class CheckoutComponent implements OnInit, OnDestroy {
  private subscription = new Subscription();
  private readonly isBrowser: boolean;
  loading = true;
  cart: Cart = { items: [], subtotal: 0 };
  addresses: Address[] = [];
  options: CheckoutOptions | null = null;
  addressId: string | null = null;
  addingAddress = false;
  method: 'online' | 'cod' | null = null;
  discountCode = '';
  discount: { code: string; amount: number } | null = null;
  notes = '';
  busy = false;
  error = '';
  /** Set when an online payment is in progress. */
  pending: { order: OrderDetail; payment: PaymentDescriptor } | null = null;
  waiting = false;
  storeName = 'Pals Paint';

  constructor(
    private store: StoreService,
    private payments: PaymentService,
    private router: Router,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    if (!this.isBrowser) return;
    this.subscription.add(this.store.storeConfig().subscribe((c) => { if (c?.branding?.store_name) this.storeName = c.branding.store_name; }));
    this.subscription.add(
      forkJoin({ cart: this.store.refreshCart(), addresses: this.store.addresses(), options: this.store.checkoutOptions() }).subscribe({
        next: ({ cart, addresses, options }) => {
          this.loading = false;
          if (!cart.items.length) {
            this.router.navigate(['/cart']);
            return;
          }
          this.cart = cart;
          this.addresses = addresses;
          this.addressId = (addresses.find((a) => a.is_default) || addresses[0])?.id || null;
          this.addingAddress = !addresses.length;
          this.options = options;
          this.method = options.payment_methods[0] || null;
        },
        error: (e) => { this.loading = false; this.error = apiError(e).message; },
      })
    );
  }

  get total(): number {
    return Math.max(0, this.cart.subtotal - (this.discount?.amount || 0));
  }

  saveAddress(a: AddressInput): void {
    this.busy = true;
    this.error = '';
    this.subscription.add(
      this.store.addAddress(a).subscribe({
        next: (saved) => {
          this.busy = false;
          this.addresses = [...this.addresses, saved];
          this.addressId = saved.id;
          this.addingAddress = false;
        },
        error: (e) => { this.busy = false; this.error = apiError(e).message; },
      })
    );
  }

  applyDiscount(): void {
    const code = this.discountCode.trim();
    if (!code) return;
    this.error = '';
    this.subscription.add(
      this.store.validateDiscount(code, this.cart.subtotal).subscribe({
        next: (d) => (this.discount = { code: d.code, amount: Number(d.amount) }),
        error: (e) => { this.discount = null; this.error = apiError(e).message; },
      })
    );
  }

  removeDiscount(): void {
    this.discount = null;
    this.discountCode = '';
  }

  placeOrder(): void {
    if (!this.addressId) { this.error = 'Choose a delivery address.'; return; }
    if (!this.method) { this.error = 'This store is not taking orders online right now.'; return; }
    this.busy = true;
    this.error = '';
    this.subscription.add(
      this.store.placeOrder({
        payment_method: this.method, address_id: this.addressId,
        discount_code: this.discount?.code, notes: this.notes.trim() || undefined,
      }).subscribe({
        next: ({ order, payment }) => {
          this.busy = false;
          if (!payment) {
            this.router.navigate(['/account/orders', order.id], { queryParams: { placed: 1 } });
            return;
          }
          this.pending = { order, payment };
          if (payment.gateway !== 'mock') this.pay();
        },
        error: (e) => { this.busy = false; this.error = apiError(e).message; },
      })
    );
  }

  /** Open (or re-open) the gateway checkout for the pending order. */
  async pay(): Promise<void> {
    if (!this.pending) return;
    this.error = '';
    try {
      const result = await this.payments.openRazorpay(this.pending.payment, this.storeName);
      if (result === 'completed') this.waitForConfirmation();
      else if (result === 'failed') this.error = 'The payment did not go through. You can try again.';
    } catch (e: any) {
      this.error = e?.message || 'Could not open the payment page.';
    }
  }

  /** Local development (server PAYMENT_GATEWAY=mock): settle through the same webhook path a real payment uses. */
  mockPay(outcome: 'captured' | 'failed'): void {
    if (!this.pending) return;
    this.subscription.add(
      this.store.mockPay(this.pending.order.id, outcome).subscribe({
        next: () => (outcome === 'captured' ? this.waitForConfirmation() : (this.error = 'Payment failed (simulated). You can try again.')),
        error: (e) => (this.error = apiError(e).message),
      })
    );
  }

  private waitForConfirmation(): void {
    if (!this.pending) return;
    const id = this.pending.order.id;
    this.waiting = true;
    this.subscription.add(
      this.payments.waitForPayment(id).subscribe((outcome) => {
        this.waiting = false;
        if (outcome === 'failed') { this.error = 'The payment was not completed.'; return; }
        // paid, or still being confirmed: the order page shows the live status
        this.router.navigate(['/account/orders', id], { queryParams: { placed: 1 } });
      })
    );
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }
}
