import { FormBuilder } from '@angular/forms';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { ProfileComponent } from './profile.component';
import { ProfileViewModelService } from './profile-view-model.service';
import { TokenService } from '../../../shared/services/token.service';
import { NotifyService } from '../../../shared/services/notify.service';
import { Professor } from '../../../../domain/entities/professor';

describe('ProfileComponent', () => {
    const professor: Professor = {
        id: 'prof-1',
        firstName: 'Ana',
        lastName: 'Pérez',
        email: 'ana@ateneo.test',
        password: '',
        emailActivated: true,
        subjects: []
    };
    let tokenService: jasmine.SpyObj<TokenService>;
    let viewModel: jasmine.SpyObj<ProfileViewModelService>;
    let notifyService: jasmine.SpyObj<NotifyService>;
    let router: jasmine.SpyObj<Router>;
    let component: ProfileComponent;

    beforeEach(() => {
        tokenService = jasmine.createSpyObj<TokenService>('TokenService', ['getUserFromToken', 'removeToken']);
        viewModel = jasmine.createSpyObj<ProfileViewModelService>('ProfileViewModelService', ['getProfessor', 'updateProfessor']);
        notifyService = jasmine.createSpyObj<NotifyService>('NotifyService', ['notify']);
        router = jasmine.createSpyObj<Router>('Router', ['navigate']);

        tokenService.getUserFromToken.and.returnValue(professor);
        viewModel.getProfessor.and.returnValue(of(professor));
        viewModel.updateProfessor.and.returnValue(of({ message: 'Profesor actualizado', data: null }));

        component = new ProfileComponent(new FormBuilder(), tokenService, viewModel, notifyService, router);
        component.ngOnInit();
        component.onEdit();
    });

    it('tras cambiar la contraseña limpia la sesión, navega al login y avisa que hay que volver a iniciar sesión', () => {
        component.profileForm.patchValue({ password: 'ActualClave1', changePassword: true });
        component.profileForm.patchValue({ newPassword: 'NuevaClave12' });

        component.onSave();

        expect(viewModel.updateProfessor).toHaveBeenCalledOnceWith(
            jasmine.objectContaining({ professorId: 'prof-1', resetPassword: 'NuevaClave12' })
        );
        expect(tokenService.removeToken).toHaveBeenCalledTimes(1);
        expect(router.navigate).toHaveBeenCalledOnceWith(['/login']);
        expect(notifyService.notify).toHaveBeenCalledOnceWith(
            'Contraseña actualizada. Iniciá sesión con la nueva contraseña',
            'success-notify',
            'Cerrar'
        );
        expect(component.isSaving).toBeFalse();
    });

    it('si no cambió la contraseña mantiene la sesión y recarga los datos del perfil', () => {
        component.profileForm.patchValue({ firstName: 'Ana María', password: 'ActualClave1' });

        component.onSave();

        expect(viewModel.updateProfessor.calls.mostRecent().args[0].resetPassword).toBeUndefined();
        expect(tokenService.removeToken).not.toHaveBeenCalled();
        expect(router.navigate).not.toHaveBeenCalled();
        expect(notifyService.notify).toHaveBeenCalledOnceWith('Profesor actualizado', 'success-notify');
        expect(viewModel.getProfessor).toHaveBeenCalledTimes(2);
    });
});
