import { HttpClient } from '@angular/common/http';
import { useCase, IResponse } from '../use-case.interface';
import { Observable } from 'rxjs';
import { Injectable } from '@angular/core';
import { buildApiUrl } from '../../../utils/api';

interface IResendVerificationUseCase {
    email: string;
}

@Injectable({
    providedIn: 'root'
})
export class ResendVerificationUseCase implements useCase<IResponse, IResendVerificationUseCase> {
    private readonly BASE_URL = buildApiUrl('professors');
    private urlResendVerification = `${this.BASE_URL}/resend-verification`;

    constructor(private httpClient: HttpClient) {}

    execute(params: IResendVerificationUseCase): Observable<IResponse> {
        return this.httpClient.post<IResponse>(this.urlResendVerification, params);
    }
}
