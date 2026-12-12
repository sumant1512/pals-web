import { Pipe, PipeTransform } from '@angular/core';

const LABELS: Record<string, string> = {
  pending: 'Placed', confirmed: 'Confirmed', processing: 'Being prepared', shipped: 'Shipped', delivered: 'Delivered',
  returned: 'Returned', cancelled: 'Cancelled', refunded: 'Refunded',
};
const PAYMENT: Record<string, string> = {
  pending: 'Awaiting payment', paid: 'Paid', failed: 'Payment failed', cod: 'Pay on delivery', refund_pending: 'Refund in progress',
};
const CLASSES: Record<string, string> = {
  pending: 'bg-secondary', confirmed: 'bg-primary', processing: 'bg-info text-dark', shipped: 'bg-info text-dark',
  delivered: 'bg-success', cancelled: 'bg-danger', returned: 'bg-warning text-dark', refunded: 'bg-dark',
  paid: 'bg-success', failed: 'bg-danger', cod: 'bg-light text-dark border', refund_pending: 'bg-warning text-dark',
};

/** `status | orderStatus` · `payment_status | orderStatus:'payment'` · `x | orderStatus:'class'` */
@Pipe({ name: 'orderStatus' })
export class OrderStatusPipe implements PipeTransform {
  transform(value: string | null | undefined, kind: 'order' | 'payment' | 'class' = 'order'): string {
    const v = value || '';
    if (kind === 'class') return CLASSES[v] || 'bg-secondary';
    return (kind === 'payment' ? PAYMENT[v] : LABELS[v]) || v;
  }
}
