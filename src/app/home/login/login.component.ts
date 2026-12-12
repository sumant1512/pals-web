import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, interval } from 'rxjs';
import { Identifier, ShopperAuthService } from 'src/app/shared/services/shopper-auth.service';
import { StoreService } from 'src/app/shared/services/store.service';
import { apiError } from 'src/app/shared/services/api.util';

/**
 * Shopper sign-in: email or mobile + one-time code. The same step creates the account on first use — there is no
 * separate sign-up form and no password (FR-34/35).
 */
@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
})
export class LoginComponent implements OnInit, OnDestroy {
  private subscription = new Subscription();
  form: FormGroup;
  channels: Array<'email' | 'sms'> = ['email'];
  mode: 'email' | 'sms' = 'email';
  otpSent = false;
  sentTo = '';
  busy = false;
  error = '';
  resendIn = 0;
  private returnUrl = '/';

  constructor(
    private fb: FormBuilder,
    private auth: ShopperAuthService,
    private store: StoreService,
    private router: Router,
    private route: ActivatedRoute
  ) {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      mobile: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
      otp: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    });
  }

  ngOnInit(): void {
    const r = this.route.snapshot.queryParamMap.get('returnUrl');
    if (r && r.startsWith('/') && !r.startsWith('//')) this.returnUrl = r;   // never redirect off-site
    if (this.auth.isLoggedIn) this.router.navigateByUrl(this.returnUrl);
    this.subscription.add(
      this.store.storeConfig().subscribe((cfg) => {
        if (cfg?.sign_in?.channels?.length) this.channels = cfg.sign_in.channels;
        if (!this.channels.includes(this.mode)) this.mode = this.channels[0];
      })
    );
  }

  setMode(m: 'email' | 'sms'): void { this.mode = m; this.error = ''; }

  private identifier(): Identifier {
    return this.mode === 'email'
      ? { email: String(this.form.value.email).trim().toLowerCase() }
      : { phone: `+91${String(this.form.value.mobile).trim()}` };
  }

  get contactValid(): boolean {
    return this.mode === 'email' ? this.form.controls['email'].valid : this.form.controls['mobile'].valid;
  }

  sendOtp(): void {
    if (!this.contactValid || this.busy) {
      this.form.controls[this.mode === 'email' ? 'email' : 'mobile'].markAsTouched();
      return;
    }
    this.busy = true;
    this.error = '';
    this.subscription.add(
      this.auth.requestOtp(this.identifier()).subscribe({
        next: (r) => {
          this.busy = false;
          this.otpSent = true;
          this.sentTo = r.contact_masked;
          this.form.controls['otp'].reset();
          this.startCooldown();
        },
        error: (e) => { this.busy = false; this.error = apiError(e).message; },
      })
    );
  }

  verifyOtp(): void {
    if (this.form.controls['otp'].invalid || this.busy) {
      this.form.controls['otp'].markAsTouched();
      return;
    }
    this.busy = true;
    this.error = '';
    this.subscription.add(
      this.auth.verifyOtp(this.identifier(), String(this.form.value.otp)).subscribe({
        next: () => { this.busy = false; this.router.navigateByUrl(this.returnUrl); },
        error: (e) => { this.busy = false; this.error = apiError(e).message; },
      })
    );
  }

  goBack(): void {
    this.otpSent = false;
    this.error = '';
    this.form.controls['otp'].reset();
  }

  private startCooldown(): void {
    this.resendIn = 30;
    const sub = interval(1000).subscribe(() => {
      this.resendIn -= 1;
      if (this.resendIn <= 0) sub.unsubscribe();
    });
    this.subscription.add(sub);
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }
}
