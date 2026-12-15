import { HttpClient } from '@angular/common/http';
import { useCase, IResponse } from '../use-case.interface';
import { Observable } from 'rxjs';
import { Injectable } from '@angular/core';
import { buildApiUrl } from '../../../utils/api';

interface IVerifyEmailUseCase {
    token: string;
}

@Injectable({
    providedIn: 'root'
})
export class VerifyEmailUseCase implements useCase<IResponse, IVerifyEmailUseCase> {
    private readonly BASE_URL = buildApiUrl('professors');
    private urlVerifyEmail = `${this.BASE_URL}/verify-email`;

    constructor(private httpClient: HttpClient) {}

    execute(params: IVerifyEmailUseCase): Observable<IResponse> {
        return this.httpClient.post<IResponse>(this.urlVerifyEmail, params);
    }
}
