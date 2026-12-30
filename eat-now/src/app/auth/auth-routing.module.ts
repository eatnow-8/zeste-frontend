import { leaveGuard } from '../core/outlet-onboarding/leave.guard';
import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LoginComponent } from './login/login.component';
import { OtpValidateComponent } from './otp-validate/otp-validate.component';
import { LandingPageComponent } from './landing-page/landing-page.component';
import { ChangePasswordComponent } from './change-password/change-password.component';
import { LoginOtpComponent } from './login-otp/login-otp.component';

import { loginGuard, passwordChangeGuard } from './auth.guard';

const routes: Routes = [

  { path: '', component: LandingPageComponent },
  { path: 'login', component: LoginComponent, canActivate: [loginGuard] },
  {
    path: 'register',
    canActivate: [loginGuard],
    data: { selfSignup: true },
    canDeactivate: [leaveGuard],
    loadComponent: () => import('../core/outlet-onboarding/outlet-onboarding.component').then(m => m.OutletOnboardingComponent)
  },
  { path: 'change-password', component: ChangePasswordComponent, canActivate: [passwordChangeGuard] },
  { path: 'otp-validate', component: OtpValidateComponent },
  { path: 'login-otp', component: LoginOtpComponent },
  { path: 'landing-page', component: LandingPageComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class AuthRoutingModule { }
