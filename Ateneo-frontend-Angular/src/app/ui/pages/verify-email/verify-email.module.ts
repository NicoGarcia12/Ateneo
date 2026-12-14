import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { VerifyEmailComponent } from './verify-email.component';
import { HeaderModule } from '../../components/header/header.module';
import { ResendVerificationModule } from '../../components/resend-verification/resend-verification.module';

@NgModule({
    declarations: [VerifyEmailComponent],
    imports: [CommonModule, RouterModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule, HeaderModule, ResendVerificationModule],
    exports: [VerifyEmailComponent]
})
export class VerifyEmailModule {}
