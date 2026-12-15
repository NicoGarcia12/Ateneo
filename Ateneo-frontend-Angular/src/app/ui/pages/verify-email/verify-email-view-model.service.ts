import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { VerifyEmailUseCase } from '../../../domain/use-cases/professor/verify-email-use-case';
import { IResponse } from '../../../domain/use-cases/use-case.interface';

@Injectable({ providedIn: 'root' })
export class VerifyEmailViewModelService {
    constructor(private verifyEmailUseCase: VerifyEmailUseCase) {}

    verifyEmail(token: string): Observable<IResponse> {
        return this.verifyEmailUseCase.execute({ token });
    }
}
