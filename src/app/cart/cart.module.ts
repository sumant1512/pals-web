import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

import { CartRoutingModule } from './cart-routing.module';
import { CartComponent } from './cart.component';
import { EmptyCartComponent } from './empty-cart/empty-cart.component';

@NgModule({
  declarations: [CartComponent, EmptyCartComponent],
  imports: [CommonModule, RouterModule, CartRoutingModule],
})
export class CartModule {}
