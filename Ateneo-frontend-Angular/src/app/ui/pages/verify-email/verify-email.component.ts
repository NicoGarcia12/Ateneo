import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { VerifyEmailViewModelService } from './verify-email-view-model.service';
import { DashboardTitleService } from '../dashboard/dashboard-title.service';

export type VerifyEmailStatus = 'loading' | 'success' | 'invalid' | 'missing-token' | 'network-error' | 'server-error';

@Component({
    selector: 'app-verify-email',
    templateUrl: './verify-email.component.html',
    styleUrls: ['./verify-email.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class VerifyEmailComponent implements OnInit {
    public readonly status = signal<VerifyEmailStatus>('loading');
    private token = '';

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private verifyEmailViewModel: VerifyEmailViewModelService,
        private dashboardTitleService: DashboardTitleService,
        private destroyRef: DestroyRef
    ) {}

    public ngOnInit(): void {
        this.dashboardTitleService.setTitle('');
        this.token = this.route.snapshot.queryParamMap.get('token')?.trim() ?? '';
        if (!this.token) {
            this.status.set('missing-token');
            return;
        }
        // El token queda solo en memoria: así no se guarda en el historial ni se filtra al compartir la URL.
        this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
        this.verify();
    }

    public verify(): void {
        this.status.set('loading');
        this.verifyEmailViewModel
            .verifyEmail(this.token)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => this.status.set('success'),
                error: (error: HttpErrorResponse) => this.status.set(this.statusForError(error))
            });
    }

    private statusForError(error: HttpErrorResponse): VerifyEmailStatus {
        if (error.status === HttpStatusCode.BadRequest) {
            return 'invalid';
        }
        return error.status === 0 ? 'network-error' : 'server-error';
    }
}
