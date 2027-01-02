import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CommunicationRoutingModule } from './communication-routing.module';
import { SharedModule } from '../../shared/shared.module';
import { MaterialModule } from '../../material/material.module';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogModule } from '@angular/material/dialog';
import { MatSelectModule } from '@angular/material/select';
import { MatOptionModule } from '@angular/material/core';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { MatSortModule } from '@angular/material/sort';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRippleModule } from '@angular/material/core';
import { TextFieldModule } from '@angular/cdk/text-field';

// Components
import { CommunicationTemplateListComponent } from './communication-template-list/communication-template-list.component';
import { CommunicationTemplateDetailComponent } from './communication-template-detail/communication-template-detail.component';
import { CommunicationTemplateDialogComponent } from './communication-template-dialog/communication-template-dialog.component';
import { LiveSearchDirective } from '../../common-library/directives/live-search.directive';

@NgModule({
    declarations: [
        CommunicationTemplateListComponent,
        CommunicationTemplateDetailComponent,
        CommunicationTemplateDialogComponent
    ],
    imports: [LiveSearchDirective, 
        CommonModule,
        CommunicationRoutingModule,
        SharedModule,
        MaterialModule,
        FormsModule,
        ReactiveFormsModule,
        MatCardModule,
        MatFormFieldModule,
        MatInputModule,
        MatButtonModule,
        MatIconModule,
        MatDialogModule,
        MatSelectModule,
        MatOptionModule,
        MatPaginatorModule,
        MatTableModule,
        MatSortModule,
        MatSlideToggleModule,
        MatProgressSpinnerModule,
        MatRippleModule,
        TextFieldModule
    ]
})
export class CommunicationModule { }
