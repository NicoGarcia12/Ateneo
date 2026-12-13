import { HttpClient } from '@angular/common/http';
import { useCase, IResponse } from '../use-case.interface';
import { Observable } from 'rxjs';
import { Injectable } from '@angular/core';
import { Subject } from '../../entities/subject';
import { buildApiUrl } from '../../../utils/api';

export interface IAddSubjectParams {
    subject: Subject;
}

@Injectable({
    providedIn: 'root'
})
export class AddSubjectUseCase implements useCase<IResponse, IAddSubjectParams> {
    private readonly url = `${buildApiUrl('subjects')}/add/`;

    constructor(private httpClient: HttpClient) {}

    execute(params: IAddSubjectParams): Observable<IResponse> {
        return this.httpClient.post<IResponse>(this.url, {
            ...params.subject
        });
    }
}
