import { Component, OnInit } from '@angular/core';
import { FormGroup, FormBuilder, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router } from '@angular/router';
import { ResolutionService } from '../../shared/services/resolution.service';
import { SignUpViewModelService } from './sign-up-view-model.service';
import { HttpErrorResponse, HttpResponse, HttpStatusCode } from '@angular/common/http';
import { IResponse } from '../../../domain/use-cases/use-case.interface';
import { NotifyService } from '../../shared/services/notify.service';
import { TokenService } from '../../shared/services/token.service';
import { DashboardTitleService } from '../dashboard/dashboard-title.service';
import { emailValidator } from '../../../utils/validators/email.validator';
import { personNameValidator } from '../../../utils/validators/person-name.validator';
import { VERIFY_EMAIL_SENT_ROUTE, VerifyEmailSentState } from '../verify-email-sent/verify-email-sent-state';

@Component({
    selector: 'app-sign-up',
    templateUrl: './sign-up.component.html',
    styleUrls: ['./sign-up.component.scss']
})
export class SignUpComponent implements OnInit {
    public signUpForm!: FormGroup;
    public isMobile: boolean = false;
    public signUpLoading: boolean = false;
    public hidePassword: boolean = true;

    public constructor(
        private fb: FormBuilder,
        private router: Router,
        private resolutionService: ResolutionService,
        private signUpViewModelService: SignUpViewModelService,
        private notifyService: NotifyService,
        private dashboardTitleService: DashboardTitleService,
        private tokenService: TokenService
    ) {}

    public ngOnInit(): void {
        if (this.tokenService.getUserFromToken() !== null) {
            this.notifyService.notify('Si quieres crear una cuenta, cierra la sesión activa', 'info-notify', 'Cerrar');
            this.router.navigate(['/dashboard/subjects']);
        }

        this.dashboardTitleService.setTitle(``);

        this.signUpForm = this.fb.group({
            firstName: ['', [Validators.required, personNameValidator()]],
            lastName: ['', [Validators.required, personNameValidator()]],
            email: ['', [Validators.required, emailValidator()]],
            password: ['', [Validators.required, Validators.minLength(10), Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{10,}$/)]]
        });

        this.resolutionService.screenWidth$.subscribe((width) => {
            this.isMobile = width <= 600;
        });
    }

    public hasError(field: string, errorType: string): boolean | undefined {
        const control = this.signUpForm.get(field);

        if (!control) {
            return undefined;
        }

        if (field === 'password' && errorType === 'pattern') {
            if (control.hasError('minlength')) {
                return false;
            }
        }

        return control.hasError(errorType) && control.touched;
    }

    public signUp(): void {
        if (!this.signUpForm.valid) {
            return;
        }
        this.signUpLoading = true;

        let { firstName, lastName, email, password } = this.signUpForm.value;
        this.signUpViewModelService.signUp(email, password, firstName.trim(), lastName.trim()).subscribe({
            next: (response: IResponse) => {
                this.signUpLoading = false;
                this.notifyService.notify(response?.message || 'Registro exitoso', 'success-notify');
                const state: VerifyEmailSentState = { email, reason: 'sign-up' };
                this.router.navigate([VERIFY_EMAIL_SENT_ROUTE], { state });
            },
            error: (error: HttpErrorResponse) => {
                this.signUpLoading = false;
                if (error.status === HttpStatusCode.TooManyRequests) {
                    this.notifyService.notify(
                        error.error?.message || 'Hiciste demasiados intentos de registro. Esperá unos minutos y volvé a intentar',
                        'warning-notify',
                        'Cerrar',
                        8
                    );
                    return;
                }
                this.notifyService.notify(error?.error?.message || 'Error al registrarse', 'error-notify', 'Cerrar');
                throw error?.error?.message;
            }
        });
    }
}
