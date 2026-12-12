import {
  Component,
  ElementRef,
  HostListener,
  OnInit,
  ViewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { FeatureService } from 'src/app/customer/feature.service';
import { APP_ROUTES } from '../../constants/app-routes.constants';
import { ShopperAuthService } from '../../services/shopper-auth.service';
import { StoreService } from '../../services/store.service';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss'],
})
export class HeaderComponent implements OnInit {
  subcription = new Subscription();
  @ViewChild('header', { static: false }) header!: ElementRef;
  scrollStatus: boolean = false;
  isHeaderOpen: boolean = false;
  isUserLoggedIn: boolean = false;
  cartCount = 0;
  headerLinks = [
    { label: 'Home', id: 'banner', routePath: APP_ROUTES.HOME },
    { label: 'About Us', id: 'about', routePath: APP_ROUTES.ABOUT_US.PARENT },
    {
      label: 'Products',
      id: 'products',
      routePath: APP_ROUTES.PRODUCTS.PARENT,
    },
  ];
  // Callback property to allow external method invocation
  callback?: () => void;
  constructor(
    private auth: ShopperAuthService,
    private store: StoreService,
    private router: Router,
    readonly featureService: FeatureService
  ) {}

  ngOnInit(): void {
    this.checkLogin();
    // Example: call the callback if it's set
    if (this.callback) {
      this.callback();
    }
  }

  checkLogin(): void {
    this.subcription.add(this.auth.loggedIn.subscribe((v) => (this.isUserLoggedIn = v)));
    this.subcription.add(this.store.cartCount.subscribe((n) => (this.cartCount = n)));
  }

  authClick(): void {
    if (this.isUserLoggedIn) {
      this.router.navigate(['/account']);
    } else {
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
    }
  }

  @HostListener('window:scroll', [])
  onWindowScroll() {
    const number =
      window.pageYOffset ||
      document.documentElement.scrollTop ||
      document.body.scrollTop ||
      0;
    if (number > 750) {
      this.scrollStatus = true;
      this.header.nativeElement.classList.add('sticky');
    } else {
      this.scrollStatus = false;
      this.header.nativeElement.classList.remove('sticky');
    }
  }

  // this function is to open and close the scrollPage in mobile and i-pad view
  navToggle() {
    if (this.isHeaderOpen) {
      setTimeout(() => {
        this.isHeaderOpen = !this.isHeaderOpen;
      }, 190);
    } else {
      this.isHeaderOpen = !this.isHeaderOpen;
    }
  }

  // this function is for scrollPage of pages
  scrollPage() {
    this.isHeaderOpen = false; // this close the scrollPage bar for i-pad and mobile view.
  }
}
