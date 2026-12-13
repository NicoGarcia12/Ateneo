import { HttpClient } from '@angular/common/http';
import { useCase } from '../use-case.interface';
import { Observable } from 'rxjs';
import { Injectable } from '@angular/core';
import { StudentDniLookup } from '../../entities/student';
import { buildApiUrl } from '../../../utils/api';

export interface IGetStudentByDniParams {
    dni: string;
}

@Injectable({
    providedIn: 'root'
})
export class GetStudentByDniUseCase implements useCase<StudentDniLookup, IGetStudentByDniParams> {
    private readonly BASE_URL = buildApiUrl('students');
    private urlByDni!: string;

    constructor(private httpClient: HttpClient) {}

    execute(params: IGetStudentByDniParams): Observable<StudentDniLookup> {
        this.urlByDni = `${this.BASE_URL}/by-dni/${params.dni}`;
        return this.httpClient.get<StudentDniLookup>(this.urlByDni);
    }
}
