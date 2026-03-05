import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SharedRoutingModule } from './shared-routing.module';
import { HeaderComponent } from './header/header.component';
import { SidenavComponent } from './sidenav/sidenav.component';
import { MaterialModule } from '../material/material.module';
import { EnCommonTableComponent } from './en-common-table/en-common-table.component';
import { BreadcrumbComponent } from './breadcrumb/breadcrumb.component';
import { TranslateModule } from '@ngx-translate/core';
import { CleanBreadcrumbPipe } from './breadcrumb/clean-breadcrumb.pipe';


@NgModule({
  declarations: [
    HeaderComponent,
    SidenavComponent,
    EnCommonTableComponent,
    BreadcrumbComponent,
    CleanBreadcrumbPipe
  ],
  imports: [
    CommonModule,
    SharedRoutingModule,
    MaterialModule,
    TranslateModule
  ],
  exports: [
    SidenavComponent,
    HeaderComponent,
    BreadcrumbComponent,
    TranslateModule,
    CleanBreadcrumbPipe
  ]
})
export class SharedModule { }
