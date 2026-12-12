import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription, timer } from 'rxjs';
import { switchMap, takeWhile } from 'rxjs/operators';
import { OrderDetail, StoreService } from '../shared/services/store.service';
import { PaymentService } from '../shared/services/payment.service';
import { apiError } from '../shared/services/api.util';

const STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

@Component({
  selector: 'app-order-detail',
  template: `
    <a routerLink="/account/orders" class="small">← All orders</a>
    <div *ngIf="loading" class="text-center py-4"><span class="spinner-border" aria-label="Loading"></span></div>
    <div *ngIf="error" class="alert alert-danger mt-3">{{ error }}</div>
    <ng-container *ngIf="order">
      <div *ngIf="justPlaced" class="alert alert-success mt-3">
        Thank you! Your order {{ order.order_number }} has been placed.
        <span *ngIf="order.payment_status === 'pending'"> We are confirming your payment — this page updates by itself.</span>
      </div>
      <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mt-3">
        <div>
          <h2 class="h4 mb-1">Order {{ order.order_number }}</h2>
          <div class="small text-muted">Placed {{ order.placed_at | date : 'd MMM y, h:mm a' }}</div>
        </div>
        <div class="d-flex gap-2">
          <span class="badge fs-6" [ngClass]="order.status | orderStatus : 'class'">{{ order.status | orderStatus }}</span>
          <span class="badge fs-6" [ngClass]="order.payment_status | orderStatus : 'class'">{{ order.payment_status | orderStatus : 'payment' }}</span>
        </div>
      </div>

      <ol *ngIf="order.status !== 'cancelled'" class="steps list-unstyled d-flex flex-wrap gap-3 my-4">
        <li *ngFor="let s of steps; let i = index" [class.done]="i <= stepIndex">
          <span class="dot"></span>{{ s | orderStatus }}
        </li>
      </ol>

      <div class="row g-4 mt-1">
        <div class="col-lg-8">
          <div class="card">
            <ul class="list-group list-group-flush">
              <li *ngFor="let i of order.items" class="list-group-item d-flex justify-content-between">
                <span>{{ i.product_name }} × {{ i.quantity }}</span><span>₹ {{ i.total_price | number : '1.0-2' }}</span>
              </li>
            </ul>
          </div>
          <div *ngIf="order.shipping_address" class="card mt-3">
            <div class="card-body small">
              <div class="fw-semibold mb-1">Delivering to</div>
              {{ order.shipping_address.recipient_name }}, {{ order.shipping_address.line1 }}<span *ngIf="order.shipping_address.line2">, {{ order.shipping_address.line2 }}</span>,
              {{ order.shipping_address.city }}, {{ order.shipping_address.state }} {{ order.shipping_address.pincode }} · {{ order.shipping_address.phone }}
            </div>
          </div>
        </div>
        <div class="col-lg-4">
          <div class="card"><div class="card-body">
            <div class="d-flex justify-content-between"><span>Subtotal</span><span>₹ {{ order.subtotal | number : '1.0-2' }}</span></div>
            <div *ngIf="+order.discount_amount > 0" class="d-flex justify-content-between text-success"><span>Discount</span><span>− ₹ {{ order.discount_amount | number : '1.0-2' }}</span></div>
            <div *ngIf="+order.tax_amount > 0" class="d-flex justify-content-between"><span>Tax</span><span>₹ {{ order.tax_amount | number : '1.0-2' }}</span></div>
            <div class="d-flex justify-content-between fw-bold fs-5 mt-2"><span>Total</span><span>₹ {{ order.total_amount | number : '1.0-2' }}</span></div>
            <div class="small text-muted mt-2">{{ order.payment_method === 'cod' ? 'Cash on delivery' : 'Online payment' }}</div>
            <div class="d-grid gap-2 mt-3">
              <ng-container *ngIf="order.payment">
                <button *ngIf="order.payment.gateway !== 'mock'" type="button" class="btn btn-primary" (click)="pay()">Complete payment</button>
                <button *ngIf="order.payment.gateway === 'mock'" type="button" class="btn btn-success" (click)="mockPay()">Simulate payment (dev)</button>
              </ng-container>
              <button *ngIf="order.invoice_available" type="button" class="btn btn-outline-primary" (click)="invoice()">Download invoice</button>
              <button *ngIf="order.can_cancel" type="button" class="btn btn-outline-danger" (click)="cancel()" [disabled]="busy">Cancel order</button>
            </div>
            <p *ngIf="order.payment_status === 'refund_pending'" class="small text-muted mt-2 mb-0">Your payment will be refunded by the store.</p>
          </div></div>
        </div>
      </div>
    </ng-container>
  `,
  styles: [
    '.steps li{color:#999;font-size:.875rem}.steps li.done{color:#014589;font-weight:600}',
    '.dot{display:inline-block;width:10px;height:10px;border-radius:50%;background:currentColor;margin-right:6px}',
  ],
})
export class OrderDetailComponent implements OnInit, OnDestroy {
  order: OrderDetail | null = null;
  loading = true;
  busy = false;
  error = '';
  justPlaced = false;
  steps = STEPS;
  private sub = new Subscription();

  constructor(private route: ActivatedRoute, private store: StoreService, private payments: PaymentService) {}

  get stepIndex(): number { return this.order ? STEPS.indexOf(this.order.status) : -1; }

  ngOnInit(): void {
    if (typeof window === 'undefined') return;
    this.justPlaced = this.route.snapshot.queryParamMap.get('placed') === '1';
    const id = this.route.snapshot.paramMap.get('id') || '';
    // refresh every 5 s while an online payment is still being confirmed
    this.sub.add(
      timer(0, 5000).pipe(
        switchMap(() => this.store.order(id)),
        takeWhile((o) => o.payment_method === 'online' && o.payment_status === 'pending' && o.status === 'pending', true)
      ).subscribe({
        next: (o) => { this.loading = false; this.order = o; },
        error: (e) => { this.loading = false; this.error = apiError(e).message; },
      })
    );
  }

  cancel(): void {
    if (!this.order || !confirm('Cancel this order?')) return;
    this.busy = true;
    this.store.cancelOrder(this.order.id).pipe(switchMap(() => this.store.order(this.order!.id))).subscribe({
      next: (o) => { this.busy = false; this.order = o; },
      error: (e) => { this.busy = false; this.error = apiError(e).message; },
    });
  }

  async pay(): Promise<void> {
    if (!this.order?.payment) return;
    try {
      const r = await this.payments.openRazorpay(this.order.payment, 'Pals Paint');
      if (r === 'completed') this.reloadUntilPaid();
    } catch (e: any) { this.error = e?.message || 'Could not open the payment page.'; }
  }

  mockPay(): void {
    if (!this.order) return;
    this.store.mockPay(this.order.id).subscribe({ next: () => this.reloadUntilPaid(), error: (e) => (this.error = apiError(e).message) });
  }

  private reloadUntilPaid(): void {
    if (!this.order) return;
    this.sub.add(this.payments.waitForPayment(this.order.id).pipe(switchMap(() => this.store.order(this.order!.id)))
      .subscribe((o) => (this.order = o)));
  }

  invoice(): void {
    if (!this.order) return;
    this.store.openInvoice(this.order.id).subscribe({ error: (e) => (this.error = apiError(e).message) });
  }

  ngOnDestroy(): void { this.sub.unsubscribe(); }
}
