import { DestroyRef } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import {
    COOLDOWN_ENDED_ANNOUNCEMENT,
    COOLDOWN_STARTED_ANNOUNCEMENT,
    RESEND_TOO_MANY_REQUESTS_MESSAGE,
    ResendVerificationComponent
} from './resend-verification.component';
import { ResendVerificationViewModelService } from './resend-verification-view-model.service';
import { NotifyService } from '../../shared/services/notify.service';

class FakeDestroyRef implements DestroyRef {
    private callbacks: (() => void)[] = [];

    onDestroy(callback: () => void): () => void {
        this.callbacks.push(callback);
        return () => undefined;
    }

    destroy(): void {
        this.callbacks.forEach((callback) => callback());
    }
}

describe('ResendVerificationComponent', () => {
    let viewModel: jasmine.SpyObj<ResendVerificationViewModelService>;
    let notifyService: jasmine.SpyObj<NotifyService>;
    let destroyRef: FakeDestroyRef;
    let component: ResendVerificationComponent;

    beforeEach(() => {
        jasmine.clock().install();
        jasmine.clock().mockDate(new Date(2026, 11, 13, 12, 0, 0));
        viewModel = jasmine.createSpyObj<ResendVerificationViewModelService>('ResendVerificationViewModelService', ['resend']);
        notifyService = jasmine.createSpyObj<NotifyService>('NotifyService', ['notify']);
        destroyRef = new FakeDestroyRef();
        component = new ResendVerificationComponent(viewModel, notifyService, destroyRef);
    });

    afterEach(() => {
        destroyRef.destroy();
        jasmine.clock().uninstall();
    });

    it('reenvía al mail recibido, muestra el mensaje genérico y bloquea el botón 60 segundos', () => {
        viewModel.resend.and.returnValue(of({ message: 'Si la cuenta existe, te mandamos un mail', data: undefined }));
        component.email = 'ana@ateneo.test';
        component.ngOnChanges();

        component.resend();

        expect(viewModel.resend).toHaveBeenCalledOnceWith('ana@ateneo.test');
        expect(notifyService.notify).toHaveBeenCalledOnceWith('Si la cuenta existe, te mandamos un mail', 'success-notify', 'Cerrar', 8);
        expect(component.secondsLeft()).toBe(60);
        expect(component.cooldownAnnouncement()).toBe(COOLDOWN_STARTED_ANNOUNCEMENT);

        component.resend();
        expect(viewModel.resend).toHaveBeenCalledTimes(1);

        jasmine.clock().tick(59_000);
        expect(component.secondsLeft()).toBe(1);
        expect(component.cooldownAnnouncement()).toBe(COOLDOWN_STARTED_ANNOUNCEMENT);

        jasmine.clock().tick(1_000);
        expect(component.secondsLeft()).toBe(0);
        expect(component.cooldownAnnouncement()).toBe(COOLDOWN_ENDED_ANNOUNCEMENT);

        component.resend();
        expect(viewModel.resend).toHaveBeenCalledTimes(2);
    });

    it('sin mail conocido exige ingresar uno válido antes de reenviar', () => {
        viewModel.resend.and.returnValue(of({ message: 'ok', data: undefined }));

        component.resend();
        expect(viewModel.resend).not.toHaveBeenCalled();

        component.form.controls.email.setValue('ana@ateneo');
        component.resend();
        expect(viewModel.resend).not.toHaveBeenCalled();

        component.form.controls.email.setValue('ana@ateneo.test');
        component.resend();

        expect(viewModel.resend).toHaveBeenCalledOnceWith('ana@ateneo.test');
    });

    it('ante un 429 avisa que hubo demasiados pedidos y también bloquea el botón', () => {
        viewModel.resend.and.returnValue(throwError(() => new HttpErrorResponse({ status: 429, statusText: 'Too Many Requests' })));
        component.email = 'ana@ateneo.test';
        component.ngOnChanges();

        component.resend();

        expect(notifyService.notify).toHaveBeenCalledOnceWith(RESEND_TOO_MANY_REQUESTS_MESSAGE, 'warning-notify', 'Cerrar', 8);
        expect(component.secondsLeft()).toBe(60);
        expect(component.loading()).toBeFalse();
    });
});
