import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

/** One pack size row on a product page, with a quantity stepper when online ordering is on. */
@Component({
  selector: 'app-product-quantity-card',
  templateUrl: './product-quantity-card.component.html',
  styleUrls: ['./product-quantity-card.component.scss'],
})
export class ProductQuantityCardComponent {
  @Input() productName!: string;
  @Input() productImage!: string;
  @Input() packSize!: string;
  @Input() price!: number | string;
  @Input() mrp?: number;
  @Input() discount?: number;
  @Input() quantity = 0;
  @Input() orderable = false;
  @Input() inStock = true;
  @Output() quantityChange = new EventEmitter<number>();

  constructor(private sanitizer: DomSanitizer) {}

  getSafeImageUrl(imgUrl: string) {
    return this.sanitizer.bypassSecurityTrustUrl(imgUrl);
  }

  change(delta: number): void {
    const next = Math.max(0, Math.min(99, (this.quantity || 0) + delta));
    if (next !== this.quantity) this.quantityChange.emit(next);
  }
}
