import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { DashboardTitleService } from '../dashboard/dashboard-title.service';
import { VerifyEmailSentReason, parseVerifyEmailSentState } from './verify-email-sent-state';

@Component({
    selector: 'app-verify-email-sent',
    templateUrl: './verify-email-sent.component.html',
    styleUrls: ['./verify-email-sent.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class VerifyEmailSentComponent implements OnInit {
    public readonly email: string | null;
    public readonly reason: VerifyEmailSentReason;

    constructor(
        router: Router,
        location: Location,
        private dashboardTitleService: DashboardTitleService
    ) {
        // getCurrentNavigation() solo existe durante la navegación; al recargar el estado sigue en history.state.
        const state = parseVerifyEmailSentState(router.getCurrentNavigation()?.extras.state ?? location.getState());
        this.email = state?.email ?? null;
        this.reason = state?.reason ?? 'sign-up';
    }

    public ngOnInit(): void {
        this.dashboardTitleService.setTitle('');
    }
}
