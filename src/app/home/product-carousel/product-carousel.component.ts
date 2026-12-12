import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { ProductsService } from 'src/app/products/products.service';
import { APP_ROUTES } from 'src/app/shared/constants/app-routes.constants';
import { IProduct } from 'src/app/products/products.interface';

@Component({
  selector: 'app-product-carousel',
  templateUrl: './product-carousel.component.html',
  styleUrls: ['./product-carousel.component.scss'],
})
export class ProductCarouselComponent implements OnInit, OnDestroy {
  private subscription = new Subscription();
  isProductsLoading = false;
  productList: IProduct[];

  constructor(
    private productsService: ProductsService,
    private router: Router,
    private activatedRoute: ActivatedRoute
  ) {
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

  navigateToProductsPage(): void {
    this.router.navigate([APP_ROUTES.PRODUCTS.PARENT]);
  }

  navigateToProduct(id: string | undefined): void {
    if (!id) return;
    this.router.navigate([APP_ROUTES.PRODUCTS.PARENT, id], {
      relativeTo: this.activatedRoute,
    });
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }
}
