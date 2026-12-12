import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Observable, timer } from 'rxjs';
import { filter, map, switchMap, take, timeout } from 'rxjs/operators';
import { PaymentDescriptor, StoreService } from './store.service';

declare const Razorpay: any;

export type PaymentOutcome = 'paid' | 'dismissed' | 'failed' | 'pending';

/**
 * Online payment hand-off. The shopper pays on the gateway's own hosted checkout (we never see card or UPI details);
 * whether the order is paid is decided by the gateway's signed webhook on the server — the browser only waits for the
 * order's payment_status to change (FR-41).
 */
@Injectable({ providedIn: 'root' })
export class PaymentService {
  private readonly isBrowser: boolean;
  private scriptLoading?: Promise<void>;

  constructor(private store: StoreService, @Inject(PLATFORM_ID) platformId: object) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  /** Opens Razorpay Checkout; resolves when the shopper finishes or closes it. */
  async openRazorpay(payment: PaymentDescriptor, storeName: string): Promise<'completed' | 'dismissed' | 'failed'> {
    if (!this.isBrowser) return 'dismissed';
    if (!payment.gateway_checkout_key) throw new Error('Online payment is not configured for this store');
    await this.loadScript();
    return new Promise((resolve) => {
      const rzp = new Razorpay({
        key: payment.gateway_checkout_key,
        order_id: payment.gateway_order_id,
        amount: Math.round(payment.amount * 100),
        currency: payment.currency,
        name: storeName,
        prefill: payment.prefill || {},
        theme: { color: '#014589' },
        handler: () => resolve('completed'),
        modal: { ondismiss: () => resolve('dismissed') },
      });
      rzp.on('payment.failed', () => resolve('failed'));
      rzp.open();
    });
  }

  /** Poll the order until the server has recorded the payment (or give up after `seconds`). */
  waitForPayment(orderId: string, seconds = 60): Observable<PaymentOutcome> {
    return timer(0, 2000).pipe(
      switchMap(() => this.store.order(orderId)),
      map((o) => (o.payment_status === 'paid' ? 'paid' : o.payment_status === 'failed' || o.status === 'cancelled' ? 'failed' : 'pending') as PaymentOutcome),
      filter((s) => s !== 'pending'),
      take(1),
      timeout({ first: seconds * 1000, with: () => timer(0).pipe(map(() => 'pending' as PaymentOutcome)) })
    );
  }

  private loadScript(): Promise<void> {
    if (typeof Razorpay !== 'undefined') return Promise.resolve();
    if (!this.scriptLoading) {
      this.scriptLoading = new Promise<void>((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://checkout.razorpay.com/v1/checkout.js';
        s.async = true;
        s.onload = () => resolve();
        s.onerror = () => { this.scriptLoading = undefined; reject(new Error('Could not load the payment page')); };
        document.head.appendChild(s);
      });
    }
    return this.scriptLoading;
  }
}
