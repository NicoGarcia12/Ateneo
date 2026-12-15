import { FormBuilder } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { throwError } from 'rxjs';
import { LoginComponent } from './login.component';
import { LoginViewModelService } from './login-view-model.service';
import { NotifyService } from '../../shared/services/notify.service';
import { TokenService } from '../../shared/services/token.service';
import { DashboardTitleService } from '../dashboard/dashboard-title.service';

describe('LoginComponent', () => {
    let viewModel: jasmine.SpyObj<LoginViewModelService>;
    let notifyService: jasmine.SpyObj<NotifyService>;
    let tokenService: jasmine.SpyObj<TokenService>;
    let router: jasmine.SpyObj<Router>;
    let component: LoginComponent;

    beforeEach(() => {
        viewModel = jasmine.createSpyObj<LoginViewModelService>('LoginViewModelService', ['login']);
        notifyService = jasmine.createSpyObj<NotifyService>('NotifyService', ['notify']);
        tokenService = jasmine.createSpyObj<TokenService>('TokenService', ['getUserFromToken', 'setToken']);
        router = jasmine.createSpyObj<Router>('Router', ['navigate']);
        const dashboardTitleService = jasmine.createSpyObj<DashboardTitleService>('DashboardTitleService', ['setTitle']);

        tokenService.getUserFromToken.and.returnValue(null);

        component = new LoginComponent(new FormBuilder(), viewModel, notifyService, tokenService, dashboardTitleService, router);
        component.ngOnInit();
        component.loginForm.setValue({ email: 'ana@ateneo.test', password: 'ClaveCorrecta1' });
    });

    it('ante un 403 EMAIL_NOT_VERIFIED lleva a la vista de verificación con el mail ingresado, sin sesión ni error', () => {
        viewModel.login.and.returnValue(
            throwError(
                () =>
                    new HttpErrorResponse({
                        status: 403,
                        statusText: 'Forbidden',
                        error: { code: 'EMAIL_NOT_VERIFIED', message: 'Tenés que verificar tu mail antes de iniciar sesión' }
                    })
            )
        );

        component.login();

        expect(viewModel.login).toHaveBeenCalledOnceWith('ana@ateneo.test', 'ClaveCorrecta1');
        expect(router.navigate).toHaveBeenCalledOnceWith(['/verify-email-sent'], {
            state: { email: 'ana@ateneo.test', reason: 'login' }
        });
        expect(tokenService.setToken).not.toHaveBeenCalled();
        expect(notifyService.notify).not.toHaveBeenCalled();
        expect(component.loadingLogin).toBeFalse();
    });
});
