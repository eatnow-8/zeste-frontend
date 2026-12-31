import { Injectable } from '@angular/core';
import {
    HttpInterceptor,
    HttpRequest,
    HttpHandler,
    HttpEvent,
    HttpErrorResponse,
    HttpResponse
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { Router } from '@angular/router';
import { TokenService } from '../services/token.service';
import { ServerNoticeService, SILENT_REQUEST } from '../services/server-notice.service';

import { MatDialog } from '@angular/material/dialog';

/** Plan modules the backend gates with 403 PLAN_UPGRADE_REQUIRED, with user-facing names. */
const PLAN_MODULE_NAMES: Record<string, string> = {
    INVENTORY: 'Stores & purchasing',
    ADVANCED_REPORTS: 'Advanced reports',
    WEBHOOKS: 'Webhooks',
    CUSTOM_TEMPLATES: 'Custom message templates'
};

/**
 * Auth Interceptor
 *
 * - Adds the Bearer token (tenant and branch come from the token; no other headers are needed)
 * - 401: session ended (expired, revoked by logout or password change) → back to login
 * - 403 PASSWORD_CHANGE_REQUIRED: temporary-password token → change-password screen
 * - 403 PLAN_UPGRADE_REQUIRED: feature not in the hostel's plan → explain and point to Plan & billing
 * - 429 RATE_LIMITED: too many requests → ask the user to wait
 * - HTTP 200 with `success:false`: business-rule refusal → show the backend's own message
 */
@Injectable()
export class AuthInterceptor implements HttpInterceptor {

    // Endpoints that don't require authentication (their screens show errors inline)
    private readonly PUBLIC_ENDPOINTS = [
        '/auth/login',
        '/auth/change-password',
        '/auth/forgot-password',
        '/zestecore/signup/'
    ];

    constructor(
        private tokenService: TokenService,
        private router: Router,
        private dialog: MatDialog,
        private notice: ServerNoticeService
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

        const silent = request.context.get(SILENT_REQUEST);

        return next.handle(request).pipe(
            tap(event => {
                if (!silent && event instanceof HttpResponse) {
                    this.announceBusinessError(event);
                }
            }),
            catchError((error: HttpErrorResponse) => {
                const code: string | undefined = error.error?.code;
                if (error.status === 401) {
                    // Token expired, revoked (logout / password change) or invalid
                    this.handleUnauthorizedError();
                } else if (error.status === 403 && code === 'PASSWORD_CHANGE_REQUIRED') {
                    this.dialog.closeAll();
                    this.router.navigate(['/auth/change-password']);
                } else if (error.status === 403 && code === 'PLAN_UPGRADE_REQUIRED') {
                    if (!silent) {
                        const name = PLAN_MODULE_NAMES[error.error?.module] || 'This feature';
                        this.notice.warn(`${name} is not included in your current plan. Upgrade from Plan & billing to use it.`);
                    }
                } else if (error.status === 429) {
                    if (!silent) {
                        this.notice.warn('Too many requests. Please wait a minute and try again.');
                    }
                }
                return throwError(() => error);
            })
        );
    }

    /** Business errors come back as HTTP 200 `{success:false, message}`; surface the real reason. */
    private announceBusinessError(event: HttpResponse<any>): void {
        const body = event.body;
        if (body && typeof body === 'object' && !(body instanceof Blob) && body.success === false) {
            const message = typeof body.message === 'string' && body.message.trim()
                ? body.message
                : 'The request could not be completed.';
            // An empty list is not an error (older backend answers success:false "No data found").
            if (/^no data found\.?$/i.test(message.trim())) {
                return;
            }
            this.notice.error(message);
        }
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
        if (!this.router.url?.startsWith('/auth/')) {
            this.notice.warn('Your session has ended. Please sign in again.');
        }
        this.router.navigate(['/auth/login']);
    }
}
