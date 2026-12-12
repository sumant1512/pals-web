import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { ProductsService } from '../products.service';
import { FeatureService } from 'src/app/customer/feature.service';
import { IProduct } from '../products.interface';

@Component({
  selector: 'app-product-list',
  templateUrl: './product-list.component.html',
  styleUrls: ['./product-list.component.scss'],
})
export class ProductListComponent implements OnInit, OnDestroy {
  private subscription = new Subscription();
  isProductsLoading = false;
  productList: IProduct[];

  constructor(
    private productsService: ProductsService,
    private router: Router,
    private activatedRoute: ActivatedRoute,
    readonly featureService: FeatureService
  ) {
    // Static catalog first (also what server-side rendering shows); replaced by the live catalog.
    this.productList = this.productsService.fallbackCatalog;
  }

  ngOnInit(): void {
    this.getProductList();
  }

  getProductList(): void {
    this.subscription.add(
      this.productsService.getCatalog().subscribe((list) => {
        this.isProductsLoading = false;
        this.productList = list;
      })
    );
  }

  navigateToProduct(id: string | undefined): void {
    if (!id) return;
    this.router.navigate([id], { relativeTo: this.activatedRoute });
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }
}
