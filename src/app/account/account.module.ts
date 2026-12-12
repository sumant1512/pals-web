import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../shared/shared.module';
import { AccountComponent } from './account.component';
import { OrdersComponent } from './orders.component';
import { OrderDetailComponent } from './order-detail.component';
import { AddressesComponent } from './addresses.component';
import { WishlistComponent } from './wishlist.component';
import { OrderStatusPipe } from './status.pipe';

const routes: Routes = [
  {
    path: '',
    component: AccountComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'orders' },
      { path: 'orders', component: OrdersComponent },
      { path: 'orders/:id', component: OrderDetailComponent },
      { path: 'addresses', component: AddressesComponent },
      { path: 'wishlist', component: WishlistComponent },
    ],
  },
];

@NgModule({
  declarations: [AccountComponent, OrdersComponent, OrderDetailComponent, AddressesComponent, WishlistComponent, OrderStatusPipe],
  imports: [CommonModule, SharedModule, RouterModule.forChild(routes)],
})
export class AccountModule {}
