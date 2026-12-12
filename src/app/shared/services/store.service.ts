import { HttpClient } from '@angular/common/http';
import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, map, shareReplay, tap } from 'rxjs/operators';
import { ACTIVE_BE } from '../constants/config';
import { unwrap } from './api.util';
import { ShopperAuthService } from './shopper-auth.service';

export interface CartLine {
  id: number;
  product_id: number;
  product_name: string;
  product_sku: string | null;
  thumbnail_url: string | null;
  stock_status: string;
  quantity: number;
  price: string | number;
  currency: string;
  line_total: string | number;
}
export interface Cart { items: CartLine[]; subtotal: number; }

export interface Address {
  id: string;
  label: string | null;
  recipient_name: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
  is_default: boolean;
}
export type AddressInput = Omit<Address, 'id' | 'is_default' | 'label' | 'line2' | 'country'> &
  Partial<Pick<Address, 'label' | 'line2' | 'country' | 'is_default'>>;

export interface PaymentDescriptor {
  gateway: 'mock' | 'razorpay' | string;
  gateway_order_id: string;
  amount: number;
  currency: string;
  gateway_checkout_key: string | null;
  pay_before: string;
  prefill: { name?: string; email?: string; contact?: string };
}

export interface OrderSummary {
  id: string;
  order_number: string;
  status: string;
  subtotal: string;
  tax_amount: string;
  total_amount: string;
  currency: string;
  placed_at: string;
  payment_method: 'online' | 'cod' | null;
  payment_status: 'pending' | 'paid' | 'failed' | 'cod' | 'refund_pending';
  paid_at: string | null;
  invoice_number: string | null;
}
export interface OrderDetail extends OrderSummary {
  discount_code: string | null;
  discount_amount: string;
  shipping_address: Partial<Address> | null;
  notes: string | null;
  items: Array<{ product_id: number; product_name: string; product_sku: string; quantity: number; unit_price: string; total_price: string }>;
  can_cancel: boolean;
  invoice_available: boolean;
  payment: PaymentDescriptor | null;
}

export interface CheckoutOptions {
  payment_methods: Array<'online' | 'cod'>;
  online_payment_available: boolean;
  cod_available: boolean;
  cancellable_statuses: string[];
  gateway: string;
  gateway_checkout_key: string | null;
}

export interface StoreConfig {
  application: { id: string; name: string };
  branding: { store_name: string; logo_url: string | null; primary_color: string | null; welcome_message: string | null };
  sign_in: { channels: Array<'email' | 'sms'>; otp_length: number };
  checkout: CheckoutOptions;
}

const SHADES_KEY = 'pals.cartShades';

/**
 * Everything the shopper does with the store through the Scan4Earn storefront API (FR-17, FR-38..43):
 * cart, wishlist, address book, checkout, orders, invoices. Prices and totals always come from the server.
 */
@Injectable({ providedIn: 'root' })
export class StoreService {
  private readonly isBrowser: boolean;
  private readonly cart$ = new BehaviorSubject<Cart>({ items: [], subtotal: 0 });
  private config$?: Observable<StoreConfig | null>;

  constructor(private http: HttpClient, private auth: ShopperAuthService, @Inject(PLATFORM_ID) platformId: object) {
    this.isBrowser = isPlatformBrowser(platformId);
    this.auth.loggedIn.subscribe((inn) => {
      if (inn && this.isBrowser) this.refreshCart().subscribe({ error: () => {} });
      else this.cart$.next({ items: [], subtotal: 0 });
    });
  }

  // ── store ──────────────────────────────────────────────────────────────────
  storeConfig(): Observable<StoreConfig | null> {
    if (!this.config$) {
      this.config$ = this.http.get(`${ACTIVE_BE}/store-config`).pipe(
        map((b) => unwrap<StoreConfig>(b)),
        catchError(() => { this.config$ = undefined; return of(null); }),
        shareReplay(1)
      );
    }
    return this.config$;
  }

  checkoutOptions(): Observable<CheckoutOptions> {
    return this.http.get(`${ACTIVE_BE}/checkout/options`).pipe(map((b) => unwrap<any>(b).options));
  }

  // ── cart ───────────────────────────────────────────────────────────────────
  get cart(): Observable<Cart> { return this.cart$.asObservable(); }
  get cartCount(): Observable<number> { return this.cart$.pipe(map((c) => c.items.reduce((n, i) => n + i.quantity, 0))); }

  refreshCart(): Observable<Cart> {
    return this.http.get(`${ACTIVE_BE}/cart`).pipe(map((b) => this.setCart(b)));
  }
  addToCart(productId: number, quantity = 1, shade?: string): Observable<Cart> {
    if (shade) this.rememberShade(productId, shade);
    return this.http.post(`${ACTIVE_BE}/cart/items`, { product_id: productId, quantity }).pipe(map((b) => this.setCart(b)));
  }
  setQuantity(productId: number, quantity: number): Observable<Cart> {
    return this.http.put(`${ACTIVE_BE}/cart/items/${productId}`, { quantity }).pipe(map((b) => this.setCart(b)));
  }
  removeFromCart(productId: number): Observable<Cart> {
    this.forgetShade(productId);
    return this.http.delete(`${ACTIVE_BE}/cart/items/${productId}`).pipe(map((b) => this.setCart(b)));
  }
  clearCart(): Observable<Cart> {
    this.writeShades({});
    return this.http.delete(`${ACTIVE_BE}/cart`).pipe(map((b) => this.setCart(b)));
  }
  private setCart(body: any): Cart {
    const c = unwrap<any>(body)?.cart || { items: [], subtotal: 0 };
    const cart: Cart = { items: c.items || [], subtotal: Number(c.subtotal || 0) };
    this.cart$.next(cart);
    return cart;
  }

  // Shade choices travel with the order (metadata) — the cart itself has no per-line notes.
  shadeOf(productId: number): string | null { return this.readShades()[productId] || null; }
  private rememberShade(productId: number, shade: string): void { const s = this.readShades(); s[productId] = shade; this.writeShades(s); }
  private forgetShade(productId: number): void { const s = this.readShades(); delete s[productId]; this.writeShades(s); }
  private readShades(): Record<string, string> {
    if (!this.isBrowser) return {};
    try { return JSON.parse(localStorage.getItem(SHADES_KEY) || '{}'); } catch { return {}; }
  }
  private writeShades(s: Record<string, string>): void {
    if (!this.isBrowser) return;
    try { localStorage.setItem(SHADES_KEY, JSON.stringify(s)); } catch { /* storage blocked */ }
  }

  // ── discounts ──────────────────────────────────────────────────────────────
  validateDiscount(code: string, subtotal: number): Observable<{ code: string; amount: number; total_after_discount: number }> {
    return this.http.post(`${ACTIVE_BE}/discounts/validate`, { code, subtotal }).pipe(map((b) => unwrap<any>(b).discount));
  }

  // ── wishlist ───────────────────────────────────────────────────────────────
  wishlist(): Observable<Array<{ product_id: number; product_name: string; price: string; thumbnail_url: string | null; stock_status: string; is_active: boolean }>> {
    return this.http.get(`${ACTIVE_BE}/wishlist`).pipe(map((b) => unwrap<any>(b).items || []));
  }
  addToWishlist(productId: number): Observable<unknown> { return this.http.post(`${ACTIVE_BE}/wishlist`, { product_id: productId }); }
  removeFromWishlist(productId: number): Observable<unknown> { return this.http.delete(`${ACTIVE_BE}/wishlist/${productId}`); }

  // ── addresses ──────────────────────────────────────────────────────────────
  addresses(): Observable<Address[]> { return this.http.get(`${ACTIVE_BE}/addresses`).pipe(map((b) => unwrap<any>(b).addresses || [])); }
  addAddress(a: AddressInput): Observable<Address> { return this.http.post(`${ACTIVE_BE}/addresses`, a).pipe(map((b) => unwrap<any>(b).address)); }
  updateAddress(id: string, a: Partial<AddressInput>): Observable<Address> {
    return this.http.put(`${ACTIVE_BE}/addresses/${id}`, a).pipe(map((b) => unwrap<any>(b).address));
  }
  deleteAddress(id: string): Observable<unknown> { return this.http.delete(`${ACTIVE_BE}/addresses/${id}`); }
  setDefaultAddress(id: string): Observable<unknown> { return this.http.post(`${ACTIVE_BE}/addresses/${id}/set-default`, {}); }

  // ── orders ─────────────────────────────────────────────────────────────────
  placeOrder(input: { payment_method: 'online' | 'cod'; address_id: string; discount_code?: string; notes?: string }):
    Observable<{ order: OrderDetail; payment: PaymentDescriptor | null }> {
    const shades: Record<string, string> = {};
    this.cart$.value.items.forEach((i) => { const s = this.shadeOf(i.product_id); if (s) shades[i.product_id] = s; });
    const body: any = { from_cart: true, ...input, ...(Object.keys(shades).length ? { metadata: { shades } } : {}) };
    if (!body.discount_code) delete body.discount_code;
    return this.http.post(`${ACTIVE_BE}/orders`, body).pipe(
      map((b) => unwrap<any>(b)),
      tap(() => { this.cart$.next({ items: [], subtotal: 0 }); this.writeShades({}); })
    );
  }
  orders(page = 1): Observable<{ orders: OrderSummary[]; pagination: { page: number; total: number; totalPages: number } }> {
    return this.http.get(`${ACTIVE_BE}/orders`, { params: { page: String(page), limit: '20' } }).pipe(map((b) => unwrap<any>(b)));
  }
  order(id: string): Observable<OrderDetail> { return this.http.get(`${ACTIVE_BE}/orders/${id}`).pipe(map((b) => unwrap<any>(b).order)); }
  cancelOrder(id: string): Observable<unknown> { return this.http.post(`${ACTIVE_BE}/orders/${id}/cancel`, {}); }

  /** The invoice is an authenticated HTML document: fetch it with the session and open it as a blob in a new tab. */
  openInvoice(id: string): Observable<void> {
    const win = this.isBrowser ? window.open('', '_blank') : null;   // opened synchronously so pop-up blockers allow it
    return this.http.get(`${ACTIVE_BE}/orders/${id}/invoice`, { responseType: 'text' }).pipe(
      map((html) => {
        const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
        if (win) win.location.href = url; else if (this.isBrowser) window.open(url, '_blank');
      }),
      catchError((e) => { win?.close(); throw e; })
    );
  }

  /** Local development only (PAYMENT_GATEWAY=mock on the server): play the payment gateway. */
  mockPay(id: string, outcome: 'captured' | 'failed' = 'captured'): Observable<unknown> {
    return this.http.post(`${ACTIVE_BE}/orders/${id}/mock-pay`, { outcome });
  }
}
