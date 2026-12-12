import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map, shareReplay } from 'rxjs/operators';
import { ACTIVE_BE } from '../shared/constants/config';
import { PRODUCT_DETAILS } from '../shared/constants/products';
import { unwrap } from '../shared/services/api.util';
import { ApiProduct, IPacket, IProduct } from './products.interface';

/**
 * Catalog from the Scan4Earn storefront API (GET /products). Each pack size is its own product (SKU); products that
 * share `attributes.family_slug` are shown as one product page with pack sizes to choose from.
 *
 * The static catalog (shared/constants/products.ts) is kept as the first paint and as the fallback if the API cannot
 * be reached, so server-side rendering and SEO never depend on the API. Static items cannot be added to the cart
 * (they carry no product id); the live catalog replaces them as soon as it loads.
 */
@Injectable({
  providedIn: 'root',
})
export class ProductsService {
  private catalog$?: Observable<IProduct[]>;

  constructor(private httpClient: HttpClient) {}

  /** Static families — rendered first (and on the server). */
  get fallbackCatalog(): IProduct[] {
    return PRODUCT_DETAILS.map((p) => ({ ...p, priceStartingFrom: minPrice(p.packSize || []) }));
  }

  /** Live product families, cached for the session; falls back to the static catalog on error. */
  getCatalog(): Observable<IProduct[]> {
    if (!this.catalog$) {
      this.catalog$ = this.httpClient.get(`${ACTIVE_BE}/products`, { params: { limit: '200' } }).pipe(
        map((body) => toFamilies(unwrap<any>(body)?.products || [])),
        map((families) => (families.length ? families : this.fallbackCatalog)),
        catchError(() => {
          this.catalog$ = undefined;   // try again next time
          return of(this.fallbackCatalog);
        }),
        shareReplay(1)
      );
    }
    return this.catalog$;
  }

  /** One family by its slug (or by the old static id, so existing links keep working). */
  getFamily(idOrSlug: string): Observable<IProduct | undefined> {
    const legacySlug = PRODUCT_DETAILS.find((s) => s._id === idOrSlug)?.slug;
    return this.getCatalog().pipe(
      map((list) => list.find((p) => p.slug === idOrSlug) || list.find((p) => !!legacySlug && p.slug === legacySlug))
    );
  }

  /** Static lookup for the first paint of a product page. */
  getFallbackFamily(idOrSlug: string): IProduct | undefined {
    return this.fallbackCatalog.find((p) => p.slug === idOrSlug || p._id === idOrSlug);
  }

  /** Back-compat for older callers: `{ status, products }`. */
  getProductList(): Observable<any> {
    return this.getCatalog().pipe(map((products) => ({ status: true, products })));
  }

  fetchShades(): Observable<any> {
    return this.httpClient.get(`/mockApi/shades1.json`);
  }
}

function minPrice(packs: IPacket[]): number {
  const prices = packs
    .map((p) => (p.price !== undefined ? p.price : p.mrp * (1 - (p.discount || 0) / 100)))
    .filter((n) => n > 0);
  return prices.length ? Math.min(...prices) : 0;
}

function toFamilies(products: ApiProduct[]): IProduct[] {
  const groups = new Map<string, ApiProduct[]>();
  for (const p of products) {
    if (!p.is_active) continue;
    const key = p.attributes?.['family_slug'] || `p-${p.id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(p);
  }
  const families: Array<IProduct & { sort: number }> = [];
  groups.forEach((items, slug) => {
    items.sort((a, b) => (a.attributes?.['pack_sort'] ?? 99) - (b.attributes?.['pack_sort'] ?? 99));
    const first = items[0];
    const a = first.attributes || {};
    const images = (first.product_images || []).filter(Boolean);
    const packs: IPacket[] = items.map((p) => ({
      productId: p.id,
      size: p.attributes?.['pack_size'] || p.product_name,
      mrp: Number(p.attributes?.['mrp'] ?? p.price),
      discount: Number(p.attributes?.['discount_percent'] ?? 0),
      price: Number(p.price),
      inStock: p.stock_status !== 'out_of_stock',
    }));
    families.push({
      slug,
      productName: a['family'] || first.product_name,
      productType: a['product_type'] || '',
      image: images[0] || first.thumbnail_url || '',
      largeImage: images[1] || images[0] || first.thumbnail_url || '',
      thumbnail: first.thumbnail_url || images[0] || '',
      shortDescription: a['short_description'] || first.description || '',
      longDescription: first.description || '',
      packSize: packs,
      isShadeEnabled: !!a['shade_enabled'],
      priceStartingFrom: minPrice(packs),
      sort: Number(a['family_sort'] ?? 99),
    });
  });
  return families.sort((x, y) => x.sort - y.sort).map(({ sort, ...f }) => f);
}
