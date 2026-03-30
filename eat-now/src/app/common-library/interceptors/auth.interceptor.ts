import { Injectable } from '@angular/core';
import {
    HttpInterceptor,
    HttpRequest,
    HttpHandler,
    HttpEvent,
    HttpErrorResponse
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { Router } from '@angular/router';
import { TokenService } from '../services/token.service';

import { MatDialog } from '@angular/material/dialog';

/**
 * Auth Interceptor
 * Automatically injects authentication headers to all outgoing HTTP requests
 * 
 * Security Features:
 * - Automatic Bearer token injection
 * - Handles 401 Unauthorized responses
 * - Excludes public endpoints from auth header injection
 * - Centralized error handling for auth failures
 */
@Injectable()
export class AuthInterceptor implements HttpInterceptor {

    // Endpoints that don't require authentication
    private readonly PUBLIC_ENDPOINTS = [
        '/auth/login',
        '/auth/change-password',
        '/auth/forgot-password',
        '/auth/reset-password'
    ];



    constructor(
        private tokenService: TokenService,
        private router: Router,
        private dialog: MatDialog
    ) { }

    intercept(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
        // Skip auth header for public endpoints
        if (this.isPublicEndpoint(request.url)) {
            return next.handle(request);
        }

        // Add auth headers if token exists
        const token = this.tokenService.getAccessToken();
        if (token) {
            request = this.addAuthHeaders(request, token);
        }

        return next.handle(request).pipe(
            catchError((error: HttpErrorResponse) => {
                if (error.status === 401) {
                    // Token expired or invalid - logout and redirect to login
                    this.handleUnauthorizedError();
                }
                return throwError(() => error);
            })
        );
    }

    /**
     * Add authentication headers to the request
     * @param request - Original HTTP request
     * @param token - JWT access token
     * @returns Cloned request with auth headers
     */
    private addAuthHeaders(request: HttpRequest<any>, token: string): HttpRequest<any> {
        return request.clone({
            setHeaders: {
                Authorization: `Bearer ${token}`
            }
        });
    }

    /**
     * Check if the endpoint is public (doesn't require auth)
     * @param url - Request URL
     * @returns boolean
     */
    private isPublicEndpoint(url: string): boolean {
        return this.PUBLIC_ENDPOINTS.some(endpoint => url.includes(endpoint));
    }

    /**
     * Handle 401 Unauthorized errors
     * Clears tokens and redirects to login
     */
    private handleUnauthorizedError(): void {
        this.dialog.closeAll();
        this.tokenService.clearAllTokens();
        this.router.navigate(['/auth/login']);
    }
}
