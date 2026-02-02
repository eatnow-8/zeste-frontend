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

    // Endpoints that require X-CLIENT-ID header (Product Config APIs)
    private readonly PRODUCT_CONFIG_ENDPOINTS = [
        '/zestecore/floors',
        '/zestecore/room-types',
        '/zestecore/amenities',
        '/zestecore/rooms',
        '/zestecore/beds',
        '/zestecore/mealtype',
        '/zestecore/menuitem',
        '/zestecore/hostelmenu',
        '/zestecore/tenants',
        '/mealtype',
        '/menuitem',
        '/hostelmenu',
        '/menu'
    ];

    constructor(
        private tokenService: TokenService,
        private router: Router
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
        const headers: { [key: string]: string } = {
            Authorization: `Bearer ${token}`
        };

        // Add X-CLIENT-ID for product configuration endpoints
        if (this.isProductConfigEndpoint(request.url)) {
            const clientId = this.tokenService.getClientId();
            if (clientId) {
                headers['X-CLIENT-ID'] = clientId;
            }
        }

        return request.clone({
            setHeaders: headers
        });
    }

    /**
     * Check if the endpoint is product config related
     * @param url - Request URL
     * @returns boolean
     */
    private isProductConfigEndpoint(url: string): boolean {
        return this.PRODUCT_CONFIG_ENDPOINTS.some(endpoint => url.includes(endpoint));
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
        this.tokenService.clearAllTokens();
        this.router.navigate(['/auth/login']);
    }
}
