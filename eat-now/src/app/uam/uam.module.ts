import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClientModule } from '@angular/common/http';
import { SharedModule } from '../shared/shared.module';
import { UamRoutingModule } from './uam-routing.module';
import { RolesComponent } from './roles/roles.component';
import { UsersComponent } from './users/users.component';
import { SharedRoutingModule } from '../shared/shared-routing.module';
import { MaterialModule } from '../material/material.module';
import { RoleDetailsComponent } from './role-details/role-details.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { UserDetailsComponent } from './user-details/user-details.component';
import { UamService } from './services/uam.service';
import { LiveSearchDirective } from '../common-library/directives/live-search.directive';

@NgModule({
  declarations: [
    RolesComponent,
    UsersComponent,
    RoleDetailsComponent,
    UserDetailsComponent
  ],
  imports: [LiveSearchDirective, 
    CommonModule,
    UamRoutingModule,
    HttpClientModule,
    SharedModule,
    MaterialModule,
    SharedRoutingModule,
    FormsModule,
    ReactiveFormsModule
  ],
  providers: [UamService]
})
export class UamModule { }
