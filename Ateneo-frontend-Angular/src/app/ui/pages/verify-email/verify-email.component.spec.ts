import { DestroyRef } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { VerifyEmailComponent } from './verify-email.component';
import { VerifyEmailViewModelService } from './verify-email-view-model.service';
import { DashboardTitleService } from '../dashboard/dashboard-title.service';
import { IResponse } from '../../../domain/use-cases/use-case.interface';

class FakeDestroyRef implements DestroyRef {
    onDestroy(): () => void {
        return () => undefined;
    }
}

describe('VerifyEmailComponent', () => {
    let viewModel: jasmine.SpyObj<VerifyEmailViewModelService>;
    let router: jasmine.SpyObj<Router>;
    let route: ActivatedRoute;

    function createComponent(queryParams: Record<string, string>): VerifyEmailComponent {
        route = { snapshot: { queryParamMap: convertToParamMap(queryParams) } } as unknown as ActivatedRoute;
        const dashboardTitleService = jasmine.createSpyObj<DashboardTitleService>('DashboardTitleService', ['setTitle']);
        const component = new VerifyEmailComponent(route, router, viewModel, dashboardTitleService, new FakeDestroyRef());
        component.ngOnInit();
        return component;
    }

    function serverError(status: number): HttpErrorResponse {
        return new HttpErrorResponse({ status, statusText: 'Error', error: { message: 'Error' } });
    }

    beforeEach(() => {
        viewModel = jasmine.createSpyObj<VerifyEmailViewModelService>('VerifyEmailViewModelService', ['verifyEmail']);
        router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    });

    it('muestra cargando mientras verifica el token y éxito cuando el back responde 200', () => {
        const response$ = new Subject<IResponse>();
        viewModel.verifyEmail.and.returnValue(response$);

        const component = createComponent({ token: 'token-123' });

        expect(viewModel.verifyEmail).toHaveBeenCalledOnceWith('token-123');
        expect(component.status()).toBe('loading');

        response$.next({ message: 'Mail verificado', data: undefined });
        response$.complete();

        expect(component.status()).toBe('success');
    });

    it('después de leer el token lo saca de la barra de direcciones reemplazando la entrada del historial', () => {
        viewModel.verifyEmail.and.returnValue(of({ message: 'Mail verificado', data: undefined }));

        createComponent({ token: 'token-123' });

        expect(router.navigate).toHaveBeenCalledOnceWith([], { relativeTo: route, queryParams: {}, replaceUrl: true });
    });

    it('muestra el error de link inválido o vencido cuando el back responde 400', () => {
        viewModel.verifyEmail.and.returnValue(throwError(() => serverError(400)));

        const component = createComponent({ token: 'token-vencido' });

        expect(component.status()).toBe('invalid');
    });

    it('sin token no llama a la API, no toca la URL y muestra que el link está incompleto', () => {
        const component = createComponent({});

        expect(viewModel.verifyEmail).not.toHaveBeenCalled();
        expect(router.navigate).not.toHaveBeenCalled();
        expect(component.status()).toBe('missing-token');
    });

    it('distingue un error de red de un error del servidor', () => {
        viewModel.verifyEmail.and.returnValue(throwError(() => serverError(0)));
        expect(createComponent({ token: 'token-123' }).status()).toBe('network-error');

        viewModel.verifyEmail.and.returnValue(throwError(() => serverError(500)));
        expect(createComponent({ token: 'token-123' }).status()).toBe('server-error');
    });

    it('al reintentar vuelve a verificar el token que quedó en memoria aunque ya no esté en la URL', () => {
        viewModel.verifyEmail.and.returnValues(
            throwError(() => serverError(503)),
            of({ message: 'Mail verificado', data: undefined })
        );

        const component = createComponent({ token: 'token-123' });
        expect(component.status()).toBe('server-error');

        component.verify();

        expect(viewModel.verifyEmail.calls.allArgs()).toEqual([['token-123'], ['token-123']]);
        expect(component.status()).toBe('success');
    });
});
