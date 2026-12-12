import { Component, OnInit } from '@angular/core';
import { Address, AddressInput, StoreService } from '../shared/services/store.service';
import { apiError } from '../shared/services/api.util';

@Component({
  selector: 'app-addresses',
  template: `
    <div *ngIf="error" class="alert alert-danger">{{ error }}</div>
    <div *ngIf="loading" class="text-center py-4"><span class="spinner-border" aria-label="Loading"></span></div>
    <div class="row g-3" *ngIf="!loading">
      <div *ngFor="let a of addresses" class="col-md-6">
        <div class="card h-100">
          <div class="card-body small" *ngIf="editing?.id !== a.id">
            <div class="d-flex justify-content-between">
              <strong>{{ a.recipient_name }}</strong>
              <span>
                <span *ngIf="a.label" class="badge bg-light text-dark">{{ a.label }}</span>
                <span *ngIf="a.is_default" class="badge bg-primary ms-1">Default</span>
              </span>
            </div>
            <div>{{ a.line1 }}<span *ngIf="a.line2">, {{ a.line2 }}</span></div>
            <div>{{ a.city }}, {{ a.state }} {{ a.pincode }}</div>
            <div>{{ a.phone }}</div>
            <div class="mt-2 d-flex gap-3">
              <button class="btn btn-link btn-sm p-0" (click)="editing = a">Edit</button>
              <button *ngIf="!a.is_default" class="btn btn-link btn-sm p-0" (click)="makeDefault(a)">Make default</button>
              <button class="btn btn-link btn-sm p-0 text-danger" (click)="remove(a)">Delete</button>
            </div>
          </div>
          <div class="card-body" *ngIf="editing?.id === a.id">
            <app-address-form [address]="a" [busy]="busy" (save)="update(a, $event)" (cancel)="editing = null"></app-address-form>
          </div>
        </div>
      </div>
      <div class="col-12">
        <button *ngIf="!adding" class="btn btn-outline-primary" (click)="adding = true">+ Add address</button>
        <div *ngIf="adding" class="card"><div class="card-body">
          <app-address-form [busy]="busy" (save)="add($event)" (cancel)="adding = false"></app-address-form>
        </div></div>
      </div>
    </div>
  `,
})
export class AddressesComponent implements OnInit {
  addresses: Address[] = [];
  loading = true;
  busy = false;
  adding = false;
  editing: Address | null = null;
  error = '';

  constructor(private store: StoreService) {}

  ngOnInit(): void { if (typeof window !== 'undefined') this.load(); }

  load(): void {
    this.store.addresses().subscribe({
      next: (a) => { this.loading = false; this.addresses = a; },
      error: (e) => { this.loading = false; this.error = apiError(e).message; },
    });
  }

  private done = { next: () => { this.busy = false; this.adding = false; this.editing = null; this.load(); },
                   error: (e: unknown) => { this.busy = false; this.error = apiError(e).message; } };

  add(a: AddressInput): void { this.busy = true; this.error = ''; this.store.addAddress(a).subscribe(this.done); }
  update(a: Address, v: AddressInput): void { this.busy = true; this.error = ''; this.store.updateAddress(a.id, v).subscribe(this.done); }
  makeDefault(a: Address): void { this.store.setDefaultAddress(a.id).subscribe(this.done); }
  remove(a: Address): void { if (confirm('Delete this address?')) this.store.deleteAddress(a.id).subscribe(this.done); }
}
