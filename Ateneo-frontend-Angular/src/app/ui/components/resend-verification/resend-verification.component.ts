import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnChanges, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { ResendVerificationViewModelService } from './resend-verification-view-model.service';
import { NotifyService } from '../../shared/services/notify.service';
import { emailValidator } from '../../../utils/validators/email.validator';
import { IResponse } from '../../../domain/use-cases/use-case.interface';

export const RESEND_COOLDOWN_SECONDS = 60;
export const RESEND_SUCCESS_FALLBACK_MESSAGE =
    'Si el mail corresponde a una cuenta sin verificar, te mandamos un nuevo link de verificación';
export const RESEND_TOO_MANY_REQUESTS_MESSAGE = 'Pediste demasiados reenvíos. Esperá unos minutos antes de volver a intentar';
const RESEND_ERROR_FALLBACK_MESSAGE = 'No pudimos reenviar el mail. Probá de nuevo en unos minutos';
export const COOLDOWN_STARTED_ANNOUNCEMENT = `Podés volver a pedirlo en ${RESEND_COOLDOWN_SECONDS} segundos`;
export const COOLDOWN_ENDED_ANNOUNCEMENT = 'Ya podés volver a pedir el mail';

@Component({
    selector: 'app-resend-verification',
    templateUrl: './resend-verification.component.html',
    styleUrls: ['./resend-verification.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ResendVerificationComponent implements OnChanges {
    @Input() public email: string | null = null;

    public readonly form = new FormGroup({
        email: new FormControl('', { nonNullable: true, validators: [Validators.required, emailValidator()] })
    });
    public readonly loading = signal(false);
    public readonly secondsLeft = signal(0);
    public readonly cooldownAnnouncement = signal('');

    private cooldownEndsAt = 0;
    private cooldownTimer: number | null = null;

    constructor(
        private resendVerificationViewModel: ResendVerificationViewModelService,
        private notifyService: NotifyService,
        private destroyRef: DestroyRef
    ) {
        this.destroyRef.onDestroy(() => this.stopCooldown());
    }

    public ngOnChanges(): void {
        if (this.email) {
            this.form.controls.email.setValue(this.email);
        }
    }

    public hasError(errorType: string): boolean {
        const control = this.form.controls.email;
        return control.hasError(errorType) && control.touched;
    }

    public resend(): void {
        if (this.form.invalid || this.loading() || this.secondsLeft() > 0) {
            return;
        }
        this.loading.set(true);

        this.resendVerificationViewModel
            .resend(this.form.controls.email.value)
            .pipe(
                finalize(() => this.loading.set(false)),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe({
                next: (response: IResponse) => {
                    this.notifyService.notify(response?.message || RESEND_SUCCESS_FALLBACK_MESSAGE, 'success-notify', 'Cerrar', 8);
                    this.startCooldown();
                },
                error: (error: HttpErrorResponse) => {
                    if (error.status === HttpStatusCode.TooManyRequests) {
                        this.notifyService.notify(error.error?.message || RESEND_TOO_MANY_REQUESTS_MESSAGE, 'warning-notify', 'Cerrar', 8);
                        this.startCooldown();
                        return;
                    }
                    this.notifyService.notify(error.error?.message || RESEND_ERROR_FALLBACK_MESSAGE, 'error-notify', 'Cerrar');
                }
            });
    }

    private startCooldown(): void {
        this.stopCooldown();
        this.cooldownEndsAt = Date.now() + RESEND_COOLDOWN_SECONDS * 1000;
        this.secondsLeft.set(RESEND_COOLDOWN_SECONDS);
        this.cooldownAnnouncement.set(COOLDOWN_STARTED_ANNOUNCEMENT);
        this.cooldownTimer = window.setInterval(() => {
            const remaining = Math.max(0, Math.ceil((this.cooldownEndsAt - Date.now()) / 1000));
            this.secondsLeft.set(remaining);
            if (remaining === 0) {
                this.stopCooldown();
                this.cooldownAnnouncement.set(COOLDOWN_ENDED_ANNOUNCEMENT);
            }
        }, 1000);
    }

    private stopCooldown(): void {
        if (this.cooldownTimer !== null) {
            window.clearInterval(this.cooldownTimer);
            this.cooldownTimer = null;
        }
    }
}
