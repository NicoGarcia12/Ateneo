import { TestBed } from '@angular/core/testing';
import { HTTP_INTERCEPTORS, HttpClient, HttpErrorResponse, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { AuthInterceptor, getApiPath, parseApiBaseUrl } from './auth.interceptor';
import { TokenService } from './services/token.service';
import { buildApiUrl } from '../../utils/api';

describe('AuthInterceptor', () => {
    const token = 'header.payload.signature';
    let http: HttpClient;
    let httpTesting: HttpTestingController;
    let tokenService: jasmine.SpyObj<TokenService>;
    let router: jasmine.SpyObj<Router>;

    beforeEach(() => {
        tokenService = jasmine.createSpyObj<TokenService>('TokenService', ['getToken', 'removeToken']);
        router = jasmine.createSpyObj<Router>('Router', ['navigate']);

        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(withInterceptorsFromDi()),
                provideHttpClientTesting(),
                { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true },
                { provide: TokenService, useValue: tokenService },
                { provide: Router, useValue: router }
            ]
        });

        http = TestBed.inject(HttpClient);
        httpTesting = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpTesting.verify();
    });

    it('agrega el header Authorization a los requests a la API cuando hay token', () => {
        tokenService.getToken.and.returnValue(token);
        const url = buildApiUrl('subjects', 'all', 'prof-1');

        http.get(url).subscribe();

        const req = httpTesting.expectOne(url);
        expect(req.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
        req.flush({});
    });

    it('no agrega el header cuando no hay token guardado', () => {
        tokenService.getToken.and.returnValue(null);
        const url = buildApiUrl('subjects', 'all', 'prof-1');

        http.get(url).subscribe();

        const req = httpTesting.expectOne(url);
        expect(req.request.headers.has('Authorization')).toBeFalse();
        req.flush({});
    });

    it('no agrega el header a requests a otros orígenes aunque haya token', () => {
        tokenService.getToken.and.returnValue(token);
        const foreignUrls = ['https://example.com/data', '//otro-host/subjects', 'http://localhost:30010/subjects', 'assets/i18n/es.json'];

        foreignUrls.forEach((url) => http.get(url).subscribe());

        foreignUrls.forEach((url) => {
            const req = httpTesting.expectOne(url);
            expect(req.request.headers.has('Authorization')).withContext(url).toBeFalse();
            req.flush({});
        });
    });

    it('ante un 401 en una ruta autenticada limpia la sesión, navega al login y propaga el error', () => {
        tokenService.getToken.and.returnValue(token);
        const url = buildApiUrl('subjects', 'all', 'prof-1');
        let received: HttpErrorResponse | undefined;

        http.get(url).subscribe({ error: (error: HttpErrorResponse) => (received = error) });
        httpTesting.expectOne(url).flush({ status: 401, message: 'Token inválido' }, { status: 401, statusText: 'Unauthorized' });

        expect(tokenService.removeToken).toHaveBeenCalledTimes(1);
        expect(router.navigate).toHaveBeenCalledOnceWith(['/login']);
        expect(received?.status).toBe(401);
    });

    it('no limpia la sesión ante errores distintos de 401', () => {
        tokenService.getToken.and.returnValue(token);
        const url = buildApiUrl('subjects', 'prof-2');

        http.get(url).subscribe({ error: () => undefined });
        httpTesting.expectOne(url).flush({ status: 403, message: 'Sin permiso' }, { status: 403, statusText: 'Forbidden' });

        expect(tokenService.removeToken).not.toHaveBeenCalled();
        expect(router.navigate).not.toHaveBeenCalled();
    });

    it('un 401 del login no redirige ni limpia la sesión y el mensaje llega al suscriptor', () => {
        tokenService.getToken.and.returnValue(null);
        const url = buildApiUrl('professors', 'login');
        let received: HttpErrorResponse | undefined;

        http.post(url, { email: 'a@b.com', password: 'mala' }).subscribe({ error: (error: HttpErrorResponse) => (received = error) });
        httpTesting.expectOne(url).flush({ status: 401, message: 'Credenciales inválidas' }, { status: 401, statusText: 'Unauthorized' });

        expect(tokenService.removeToken).not.toHaveBeenCalled();
        expect(router.navigate).not.toHaveBeenCalled();
        expect(received?.error.message).toBe('Credenciales inválidas');
    });

    it('un 401 del reseteo de contraseña no redirige aunque haya un token guardado', () => {
        tokenService.getToken.and.returnValue(token);
        const url = buildApiUrl('professors', 'verify-reset-code');

        http.post(url, { email: 'a@b.com', code: '000000' }).subscribe({ error: () => undefined });
        httpTesting.expectOne(url).flush({ status: 401, message: 'Código incorrecto' }, { status: 401, statusText: 'Unauthorized' });

        expect(tokenService.removeToken).not.toHaveBeenCalled();
        expect(router.navigate).not.toHaveBeenCalled();
    });

    it('un 401 de la verificación o el reenvío del mail no redirige ni limpia un token viejo', () => {
        tokenService.getToken.and.returnValue(token);
        const urls = [buildApiUrl('professors', 'verify-email'), buildApiUrl('professors', 'resend-verification')];

        urls.forEach((url) => http.post(url, {}).subscribe({ error: () => undefined }));
        urls.forEach((url) =>
            httpTesting.expectOne(url).flush({ status: 401, message: 'No autorizado' }, { status: 401, statusText: 'Unauthorized' })
        );

        expect(tokenService.removeToken).not.toHaveBeenCalled();
        expect(router.navigate).not.toHaveBeenCalled();
    });
});

describe('getApiPath', () => {
    const documentBase = 'http://localhost:4200/';

    it('no reconoce ningún request como de la API si apiBaseUrl está vacía o no es una URL absoluta válida', () => {
        ['', '   ', '/api', 'localhost:3001', 'ftp://localhost:3001', 'http://'].forEach((rawBase) => {
            const apiBase = parseApiBaseUrl(rawBase);
            expect(getApiPath('http://localhost:4200/subjects', apiBase, documentBase))
                .withContext(rawBase)
                .toBeNull();
            expect(getApiPath('/subjects', apiBase, documentBase))
                .withContext(rawBase)
                .toBeNull();
        });
    });

    it('exige el mismo origen y el prefijo de path completo de apiBaseUrl', () => {
        const apiBase = parseApiBaseUrl('https://api.ateneo.test/v1/');

        expect(getApiPath('https://api.ateneo.test/v1/professors/login?x=1', apiBase, documentBase)).toBe('/professors/login');
        expect(getApiPath('https://api.ateneo.test/v1', apiBase, documentBase)).toBe('');
        expect(getApiPath('https://api.ateneo.test/v10/subjects', apiBase, documentBase)).toBeNull();
        expect(getApiPath('https://api.ateneo.test/subjects', apiBase, documentBase)).toBeNull();
        expect(getApiPath('http://api.ateneo.test/v1/subjects', apiBase, documentBase)).toBeNull();
        expect(getApiPath('https://api.ateneo.test:8443/v1/subjects', apiBase, documentBase)).toBeNull();
        expect(getApiPath('//otro-host/v1/subjects', apiBase, 'https://api.ateneo.test/')).toBeNull();
    });
});
