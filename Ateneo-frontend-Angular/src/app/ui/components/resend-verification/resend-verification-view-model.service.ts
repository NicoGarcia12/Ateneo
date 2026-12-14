import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ResendVerificationUseCase } from '../../../domain/use-cases/professor/resend-verification-use-case';
import { IResponse } from '../../../domain/use-cases/use-case.interface';

@Injectable({ providedIn: 'root' })
export class ResendVerificationViewModelService {
    constructor(private resendVerificationUseCase: ResendVerificationUseCase) {}

    resend(email: string): Observable<IResponse> {
        return this.resendVerificationUseCase.execute({ email });
    }
}
