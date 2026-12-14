import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { VerifyEmailSentComponent } from './verify-email-sent.component';
import { HeaderModule } from '../../components/header/header.module';
import { ResendVerificationModule } from '../../components/resend-verification/resend-verification.module';

@NgModule({
    declarations: [VerifyEmailSentComponent],
    imports: [CommonModule, RouterModule, MatIconModule, HeaderModule, ResendVerificationModule],
    exports: [VerifyEmailSentComponent]
})
export class VerifyEmailSentModule {}
