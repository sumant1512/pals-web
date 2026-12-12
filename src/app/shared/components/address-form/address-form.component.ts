import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Address, AddressInput } from '../../services/store.service';

/** Delivery address form (Indian addresses: 6-digit PIN, 10-digit mobile). Used by checkout and the address book. */
@Component({
  selector: 'app-address-form',
  templateUrl: './address-form.component.html',
})
export class AddressFormComponent implements OnChanges {
  @Input() address: Address | null = null;
  @Input() busy = false;
  @Input() submitLabel = 'Save address';
  @Output() save = new EventEmitter<AddressInput>();
  @Output() cancel = new EventEmitter<void>();
  form: FormGroup;

  constructor(fb: FormBuilder) {
    this.form = fb.group({
      label: [''],
      recipient_name: ['', [Validators.required, Validators.maxLength(120)]],
      phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
      line1: ['', [Validators.required, Validators.maxLength(200)]],
      line2: ['', [Validators.maxLength(200)]],
      city: ['', [Validators.required, Validators.maxLength(80)]],
      state: ['', [Validators.required, Validators.maxLength(80)]],
      pincode: ['', [Validators.required, Validators.pattern(/^[1-9]\d{5}$/)]],
    });
  }

  ngOnChanges(): void {
    if (this.address) {
      this.form.patchValue({ ...this.address, phone: String(this.address.phone || '').replace(/^\+91/, '') });
    }
  }

  invalid(name: string): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.value;
    this.save.emit({
      label: v.label || null,
      recipient_name: v.recipient_name.trim(),
      phone: `+91${v.phone}`,
      line1: v.line1.trim(),
      line2: v.line2 ? v.line2.trim() : null,
      city: v.city.trim(),
      state: v.state.trim(),
      pincode: v.pincode,
      country: 'IN',
    });
  }
}
