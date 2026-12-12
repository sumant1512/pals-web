/** One pack size of a paint = one Scan4Earn product (SKU). */
export interface IPacket {
  _id?: string;
  /** Scan4Earn product id — what the cart, wishlist and orders use. Absent on the static fallback catalog. */
  productId?: number;
  size: string;
  mrp: number;
  discount: number;
  /** Selling price (after the pack's discount). */
  price?: number;
  inStock?: boolean;
}

/** A paint "family" (e.g. Plastic Paint · Interior) shown as one product page with its pack sizes. */
export interface IProduct {
  _id?: string;
  /** URL id of the product page (family slug, e.g. "plastic-interior"). */
  slug?: string;
  productName: string;
  productType: string;
  image: string;
  largeImage: string;
  thumbnail: string;
  shortDescription: string;
  longDescription: string;
  packSize?: Array<IPacket>;
  price?: string;
  isShadeEnabled?: boolean;
  updatedAt?: string;
  createdAt?: string;
  __v?: number;
  priceStartingFrom?: number;
}

/** A product row as the Scan4Earn storefront API returns it. */
export interface ApiProduct {
  id: number;
  product_name: string;
  product_sku: string | null;
  description: string | null;
  price: string | number;
  currency: string;
  thumbnail_url: string | null;
  product_images: string[] | null;
  is_active: boolean;
  attributes: Record<string, any>;
  stock_status?: string;
}
