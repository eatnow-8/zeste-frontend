import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CommunicationTemplateListComponent } from './communication-template-list/communication-template-list.component';
import { CommunicationTemplateDetailComponent } from './communication-template-detail/communication-template-detail.component';

const routes: Routes = [
    {
        path: 'templates',
        component: CommunicationTemplateListComponent
    },
    {
        path: 'templates/all',
        component: CommunicationTemplateListComponent
    },
    {
        path: 'templates/new',
        component: CommunicationTemplateDetailComponent
    },
    {
        path: 'templates/:id',
        component: CommunicationTemplateDetailComponent
    },
    {
        path: 'webhooks',
        loadComponent: () => import('./webhooks/webhooks.component').then(m => m.WebhooksComponent),
        data: { breadcrumb: 'Webhooks' }
    },
    {
        path: 'deliveries',
        loadComponent: () => import('./delivery-log/delivery-log.component').then(m => m.DeliveryLogComponent),
        data: { breadcrumb: 'Delivery log' }
    }
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule]
})
export class CommunicationRoutingModule { }
