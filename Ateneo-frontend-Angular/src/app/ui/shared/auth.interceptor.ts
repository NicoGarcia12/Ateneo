import { Injectable } from '@angular/core';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpStatusCode } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, throwError } from 'rxjs';
import { TokenService } from './services/token.service';
import { environment } from '../../../environments/environment';

// Endpoints del back que no exigen token: sus 401 son errores de credenciales o código y los maneja cada componente.
const PUBLIC_API_PATHS: Record<string, true> = {
    '/professors/login': true,
    '/professors/sign-up': true,
    '/professors/request-password-reset': true,
    '/professors/verify-reset-code': true,
    '/professors/reset-password': true,
    '/professors/verify-email': true,
    '/professors/resend-verification': true
};

export function parseApiBaseUrl(rawBaseUrl: string): URL | null {
    try {
        const url = new URL(rawBaseUrl);
        return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
    } catch {
        return null;
    }
}

export function getApiPath(requestUrl: string, apiBase: URL | null, documentBaseUrl: string = document.baseURI): string | null {
    if (!apiBase) {
        return null;
    }

    let url: URL;
    try {
        url = new URL(requestUrl, documentBaseUrl);
    } catch {
        return null;
    }

    const basePath = apiBase.pathname.replace(/\/+$/, '');
    if (url.origin !== apiBase.origin || (url.pathname !== basePath && !url.pathname.startsWith(`${basePath}/`))) {
        return null;
    }
    return url.pathname.slice(basePath.length).replace(/\/+$/, '');
}

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
    private readonly apiBase = parseApiBaseUrl(environment.apiBaseUrl);

    constructor(
        private tokenService: TokenService,
        private router: Router
    ) {}

    public intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
        const apiPath = getApiPath(req.url, this.apiBase);
        if (apiPath === null) {
            return next.handle(req);
        }

        const token = this.tokenService.getToken();
        const authReq = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

        return next.handle(authReq).pipe(
            catchError((error: unknown) => {
                if (
                    error instanceof HttpErrorResponse &&
                    error.status === HttpStatusCode.Unauthorized &&
                    PUBLIC_API_PATHS[apiPath] !== true
                ) {
                    this.tokenService.removeToken();
                    this.router.navigate(['/login']);
                }
                return throwError(() => error);
            })
        );
    }
}
