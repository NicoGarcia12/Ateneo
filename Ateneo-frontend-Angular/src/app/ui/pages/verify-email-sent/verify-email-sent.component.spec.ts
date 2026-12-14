import { Location } from '@angular/common';
import { Navigation, Router } from '@angular/router';
import { VerifyEmailSentComponent } from './verify-email-sent.component';
import { DashboardTitleService } from '../dashboard/dashboard-title.service';

describe('VerifyEmailSentComponent', () => {
    let router: jasmine.SpyObj<Router>;
    let location: jasmine.SpyObj<Location>;
    let dashboardTitleService: jasmine.SpyObj<DashboardTitleService>;

    beforeEach(() => {
        router = jasmine.createSpyObj<Router>('Router', ['getCurrentNavigation']);
        location = jasmine.createSpyObj<Location>('Location', ['getState']);
        dashboardTitleService = jasmine.createSpyObj<DashboardTitleService>('DashboardTitleService', ['setTitle']);
    });

    it('toma el mail y el motivo del estado de la navegación', () => {
        router.getCurrentNavigation.and.returnValue({
            extras: { state: { email: 'ana@ateneo.test', reason: 'login' } }
        } as unknown as Navigation);

        const component = new VerifyEmailSentComponent(router, location, dashboardTitleService);

        expect(component.email).toBe('ana@ateneo.test');
        expect(component.reason).toBe('login');
    });

    it('al recargar la página recupera el mail del historial del navegador', () => {
        router.getCurrentNavigation.and.returnValue(null);
        location.getState.and.returnValue({ email: 'ana@ateneo.test', reason: 'sign-up', navigationId: 3 });

        const component = new VerifyEmailSentComponent(router, location, dashboardTitleService);

        expect(component.email).toBe('ana@ateneo.test');
        expect(component.reason).toBe('sign-up');
    });

    it('si se entra sin estado no inventa un mail', () => {
        router.getCurrentNavigation.and.returnValue(null);
        location.getState.and.returnValue({ navigationId: 1 });

        const component = new VerifyEmailSentComponent(router, location, dashboardTitleService);

        expect(component.email).toBeNull();
    });
});
