import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SharedRoutingModule } from './shared-routing.module';
import { HeaderComponent } from './header/header.component';
import { SidenavComponent } from './sidenav/sidenav.component';
import { MaterialModule } from '../material/material.module';
import { EnCommonTableComponent } from './en-common-table/en-common-table.component';
import { BreadcrumbComponent } from './breadcrumb/breadcrumb.component';
import { TranslateModule } from '@ngx-translate/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { CleanBreadcrumbPipe } from './breadcrumb/clean-breadcrumb.pipe';
import { MaskPipe } from './pipes/mask.pipe';
import { MaskInputDirective } from './pipes/mask-input.directive';
import { InrPipe } from './pipes/inr.pipe';
import { GlobalSearchComponent } from './global-search/global-search.component';
import { PageSizeSelectComponent } from './page-size-select/page-size-select.component';


@NgModule({
  declarations: [
    HeaderComponent,
    SidenavComponent,
    BreadcrumbComponent,
    CleanBreadcrumbPipe
  ],
  imports: [
    CommonModule,
    SharedRoutingModule,
    MaterialModule,
    TranslateModule,
    FormsModule,
    ReactiveFormsModule,
    MaskPipe,
    MaskInputDirective,
    InrPipe,
    EnCommonTableComponent,
    GlobalSearchComponent,
    PageSizeSelectComponent
  ],
  exports: [
    SidenavComponent,
    HeaderComponent,
    BreadcrumbComponent,
    TranslateModule,
    FormsModule,
    ReactiveFormsModule,
    CleanBreadcrumbPipe,
    MaskPipe,
    MaskInputDirective,
    InrPipe,
    EnCommonTableComponent,
    PageSizeSelectComponent
  ]
})
export class SharedModule { }
