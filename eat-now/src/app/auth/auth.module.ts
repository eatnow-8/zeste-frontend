import { LegalLinkComponent } from '../shared/legal-link/legal-link.component';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { AuthRoutingModule } from './auth-routing.module';
import { MaterialModule } from '../material/material.module';

import { LoginComponent } from './login/login.component';
import { OtpValidateComponent } from './otp-validate/otp-validate.component';
import { LandingPageComponent } from './landing-page/landing-page.component';
import { ChangePasswordComponent } from './change-password/change-password.component';
import { LoginOtpComponent } from './login-otp/login-otp.component';

@NgModule({
  declarations: [
    LoginComponent,
    LandingPageComponent,
    OtpValidateComponent,
    ChangePasswordComponent,
    LoginOtpComponent
  ],
  imports: [
    LegalLinkComponent,
    CommonModule,
    AuthRoutingModule,
    MaterialModule,
    FormsModule,
    ReactiveFormsModule
  ]
})
export class AuthModule { }