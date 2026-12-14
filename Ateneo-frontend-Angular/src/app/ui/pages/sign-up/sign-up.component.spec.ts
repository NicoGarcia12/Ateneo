import { FormBuilder } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { SignUpComponent } from './sign-up.component';
import { SignUpViewModelService } from './sign-up-view-model.service';
import { ResolutionService } from '../../shared/services/resolution.service';
import { NotifyService } from '../../shared/services/notify.service';
import { TokenService } from '../../shared/services/token.service';
import { DashboardTitleService } from '../dashboard/dashboard-title.service';

describe('SignUpComponent', () => {
    let viewModel: jasmine.SpyObj<SignUpViewModelService>;
    let notifyService: jasmine.SpyObj<NotifyService>;
    let tokenService: jasmine.SpyObj<TokenService>;
    let router: jasmine.SpyObj<Router>;
    let component: SignUpComponent;

    beforeEach(() => {
        viewModel = jasmine.createSpyObj<SignUpViewModelService>('SignUpViewModelService', ['signUp']);
        notifyService = jasmine.createSpyObj<NotifyService>('NotifyService', ['notify']);
        tokenService = jasmine.createSpyObj<TokenService>('TokenService', ['getUserFromToken', 'setToken']);
        router = jasmine.createSpyObj<Router>('Router', ['navigate']);
        const resolutionService = jasmine.createSpyObj<ResolutionService>('ResolutionService', [], { screenWidth$: of(1024) });
        const dashboardTitleService = jasmine.createSpyObj<DashboardTitleService>('DashboardTitleService', ['setTitle']);
        tokenService.getUserFromToken.and.returnValue(null);

        component = new SignUpComponent(
            new FormBuilder(),
            router,
            resolutionService,
            viewModel,
            notifyService,
            dashboardTitleService,
            tokenService
        );
        component.ngOnInit();
        component.signUpForm.setValue({ firstName: 'Ana', lastName: 'Pérez', email: 'ana@ateneo.test', password: 'ClaveSegura1' });
    });

    it('tras registrarse lleva a la vista de verificación con el mail registrado, sin iniciar sesión', () => {
        viewModel.signUp.and.returnValue(of({ message: 'Te mandamos un mail para verificar tu cuenta', data: undefined }));

        component.signUp();

        expect(viewModel.signUp).toHaveBeenCalledOnceWith('ana@ateneo.test', 'ClaveSegura1', 'Ana', 'Pérez');
        expect(router.navigate).toHaveBeenCalledOnceWith(['/verify-email-sent'], {
            state: { email: 'ana@ateneo.test', reason: 'sign-up' }
        });
        expect(notifyService.notify).toHaveBeenCalledOnceWith('Te mandamos un mail para verificar tu cuenta', 'success-notify');
        expect(tokenService.setToken).not.toHaveBeenCalled();
        expect(component.signUpLoading).toBeFalse();
    });

    it('no envía el registro si el nombre o el apellido no cumplen las reglas del back', () => {
        const invalidNames: [string, string][] = [
            ['   ', 'blankName'],
            ['A'.repeat(51), 'nameTooLong'],
            ['Ana\nMaría', 'invalidNameCharacters'],
            ['<b>Ana', 'invalidNameCharacters'],
            ['Ana www.spam.com', 'nameContainsUrl'],
            ['https://spam.com', 'nameContainsUrl']
        ];

        invalidNames.forEach(([name, errorKey]) => {
            component.signUpForm.controls['lastName'].setValue(name);
            component.signUpForm.controls['lastName'].markAsTouched();

            component.signUp();

            expect(component.hasError('lastName', errorKey)).withContext(name).toBeTrue();
        });
        expect(viewModel.signUp).not.toHaveBeenCalled();
    });

    it('ante un 429 muestra el mensaje del back y no navega', () => {
        viewModel.signUp.and.returnValue(
            throwError(
                () =>
                    new HttpErrorResponse({
                        status: 429,
                        statusText: 'Too Many Requests',
                        error: { status: 429, message: 'Demasiados registros. Probá en 15 minutos' }
                    })
            )
        );

        component.signUp();

        expect(notifyService.notify).toHaveBeenCalledOnceWith('Demasiados registros. Probá en 15 minutos', 'warning-notify', 'Cerrar', 8);
        expect(router.navigate).not.toHaveBeenCalled();
        expect(component.signUpLoading).toBeFalse();
    });
});
