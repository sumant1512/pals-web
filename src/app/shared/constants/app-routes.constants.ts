export const APP_ROUTES = {
  HOME: '',
  LOGIN: 'login',
  CHECKOUT: 'checkout',
  ACCOUNT: 'account',
  TRY_ON: 'try-on',
  PRODUCTS: {
    PARENT: 'products',
  },
  CART: {
    PARENT: 'cart',
  },
  ABOUT_US: {
    PARENT: 'about',
  },
  CONTACT_US: {
    PARENT: 'contact',
  },
  ESTIMATE: {
    PARENT: 'estimate',
    CHILD_ROUTES: {
      PREVIEW: 'preview',
    },
  },
};
