import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

interface ErrorInfo {
    code: string;
    title: string;
    message: string;
    illustration: string;
}

import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
    selector: 'app-error-pages',
    templateUrl: './error-pages.component.html',
    styleUrls: ['./error-pages.component.scss'],
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [CommonModule, MatButtonModule, MatIconModule]
})
export class ErrorPagesComponent implements OnInit {
    errorInfo: ErrorInfo = {
        code: '404',
        title: 'Page Not Found',
        message: "Oops! The page you're looking for doesn't exist or has been moved.",
        illustration: 'assets/Images/errors/error_404.png'
    };

    constructor(private route: ActivatedRoute, private router: Router, private cdr: ChangeDetectorRef) { }

    ngOnInit(): void {
        this.route.params.subscribe(params => {
            const code = params['code'];
            this.setErrorDetails(code);
            this.cdr.markForCheck();
        });
    }

    setErrorDetails(code: string): void {
        switch (code) {
            case '500':
                this.errorInfo = {
                    code: '500',
                    title: 'Internal Server Error',
                    message: 'Something went wrong on our end. We are working to fix it as soon as possible.',
                    illustration: 'assets/Images/errors/error_500.png'
                };
                break;
            case '403':
                this.errorInfo = {
                    code: '403',
                    title: 'Access Forbidden',
                    message: "You don't have permission to access this page. Please contact your administrator.",
                    illustration: 'assets/Images/errors/error_403.png'
                };
                break;
            case '404':
            default:
                this.errorInfo = {
                    code: code || '404',
                    title: code === '404' ? 'Page Not Found' : 'Something Went Wrong',
                    message: code === '404'
                        ? "Oops! The page you're looking for doesn't exist or has been moved."
                        : "An unexpected error occurred. Please try again later.",
                    illustration: 'assets/Images/errors/error_404.png'
                };
                break;
        }
    }

    goHome(): void {
        this.router.navigate(['/core/dashboard']);
    }

    goBack(): void {
        window.history.back();
    }
}
