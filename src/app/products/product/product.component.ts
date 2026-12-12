import { Component, Inject, OnDestroy, OnInit, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { DomSanitizer } from '@angular/platform-browser';
import { Subscription, concat } from 'rxjs';
import { last } from 'rxjs/operators';
import { ProductsService } from '../products.service';
import { IPacket, IProduct } from '../products.interface';
import { FAQS } from './faq.contants';
import { FeatureService } from 'src/app/customer/feature.service';
import { ShopperAuthService } from 'src/app/shared/services/shopper-auth.service';
import { StoreService } from 'src/app/shared/services/store.service';
import { apiError } from 'src/app/shared/services/api.util';

@Component({
  selector: 'app-product',
  templateUrl: './product.component.html',
  styleUrls: ['./product.component.scss'],
})
export class ProductComponent implements OnInit, OnDestroy {
  subscription = new Subscription();
  productDetails!: IProduct;
  /** Quantity chosen per pack (keyed by Scan4Earn product id). */
  quantities: Record<number, number> = {};
  selectedShade: string | null = null;
  showModal = false;
  busy = false;
  message = '';
  error = '';
  wishlisted = false;
  faqQuestions = FAQS;
  private readonly isBrowser: boolean;

  constructor(
    private router: Router,
    private activatedRoute: ActivatedRoute,
    private productsService: ProductsService,
    readonly featureService: FeatureService,
    private auth: ShopperAuthService,
    private store: StoreService,
    private sanitizer: DomSanitizer,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    this.subscription.add(
      this.activatedRoute.paramMap.subscribe((p) => this.getProduct(p.get('id') || ''))
    );
  }

  get orderingEnabled(): boolean {
    return this.featureService.isEnabled('isOnlineOrderEnabled') && !!this.productDetails?.packSize?.some((p) => p.productId);
  }

  get selectedCount(): number {
    return Object.values(this.quantities).reduce((n, q) => n + (q || 0), 0);
  }

  get selectedTotal(): number {
    return (this.productDetails?.packSize || []).reduce((sum, p) => sum + (p.productId ? (this.quantities[p.productId] || 0) * (p.price || 0) : 0), 0);
  }

  getSafeImageUrl(imgUrl: string) {
    return this.sanitizer.bypassSecurityTrustUrl(imgUrl);
  }

  getProduct(id: string): void {
    const fallback = this.productsService.getFallbackFamily(id);
    if (fallback) this.productDetails = fallback;
    this.quantities = {};
    this.subscription.add(
      this.productsService.getFamily(id).subscribe((live) => {
        if (live) {
          // the static copy has the full "instructions to use" text; keep it if the live one is shorter
          const longDescription =
            fallback && (fallback.longDescription || '').length > (live.longDescription || '').length ? fallback.longDescription : live.longDescription;
          this.productDetails = { ...live, longDescription };
          if (this.isBrowser && this.auth.isLoggedIn) this.loadWishlistState();
        } else if (!fallback) {
          this.router.navigate(['/products']);
        }
      })
    );
  }

  setQuantity(pack: IPacket, q: number): void {
    if (pack.productId) this.quantities = { ...this.quantities, [pack.productId]: q };
    this.message = '';
    this.error = '';
  }

  openModal() {
    if (this.featureService.isEnabled('isShadeEnabled') && this.productDetails?.isShadeEnabled !== false) {
      this.showModal = true;
    } else {
      this.error = 'This product does not have shade selection. Contact us for more details.';
    }
  }

  closeModal() {
    this.showModal = false;
  }

  onShade(shade: string): void {
    this.selectedShade = shade;
    this.showModal = false;
  }

  private requireLogin(): boolean {
    if (this.auth.isLoggedIn) return true;
    this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
    return false;
  }

  addToCart(thenCheckout = false): void {
    if (!this.requireLogin() || this.busy) return;
    const lines = (this.productDetails.packSize || []).filter((p) => p.productId && this.quantities[p.productId] > 0);
    if (!lines.length) {
      this.error = 'Choose a pack size and quantity first.';
      return;
    }
    this.busy = true;
    this.error = '';
    // one call per pack, in order (the cart endpoint adds to an existing line)
    this.subscription.add(
      concat(...lines.map((p) => this.store.addToCart(p.productId!, this.quantities[p.productId!], this.selectedShade || undefined)))
        .pipe(last())
        .subscribe({
          next: () => {
            this.busy = false;
            this.quantities = {};
            if (thenCheckout) this.router.navigate(['/cart']);
            else this.message = 'Added to your cart.';
          },
          error: (e) => {
            this.busy = false;
            this.error = apiError(e).message;
          },
        })
    );
  }

  toggleWishlist(): void {
    if (!this.requireLogin()) return;
    const first = this.productDetails.packSize?.find((p) => p.productId);
    if (!first?.productId) return;
    const call = this.wishlisted ? this.store.removeFromWishlist(first.productId) : this.store.addToWishlist(first.productId);
    this.subscription.add(
      call.subscribe({
        next: () => (this.wishlisted = !this.wishlisted),
        error: (e) => (this.error = apiError(e).message),
      })
    );
  }

  private loadWishlistState(): void {
    const ids = new Set((this.productDetails.packSize || []).map((p) => p.productId));
    this.subscription.add(
      this.store.wishlist().subscribe({
        next: (items) => (this.wishlisted = items.some((i) => ids.has(i.product_id))),
        error: () => {},
      })
    );
  }

  navigateToTryOn(): void {
    this.router.navigateByUrl('try-on');
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }
}
