import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ResendVerificationComponent } from './resend-verification.component';
import { SubmitModule } from '../submit/submit.module';

@NgModule({
    declarations: [ResendVerificationComponent],
    imports: [CommonModule, ReactiveFormsModule, MatFormFieldModule, MatInputModule, SubmitModule],
    exports: [ResendVerificationComponent]
})
export class ResendVerificationModule {}
