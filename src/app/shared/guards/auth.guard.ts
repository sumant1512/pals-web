import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ShopperAuthService } from '../services/shopper-auth.service';

/** Pages that need a signed-in shopper (cart, checkout, account). Server-side rendering always lets the browser decide. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(ShopperAuthService);
  const router = inject(Router);
  if (typeof window === 'undefined') return true;
  if (auth.isLoggedIn) return true;
  return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};
