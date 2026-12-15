export type VerifyEmailSentReason = 'sign-up' | 'login';

export interface VerifyEmailSentState {
    email: string;
    reason: VerifyEmailSentReason;
}

export const VERIFY_EMAIL_SENT_ROUTE = '/verify-email-sent';

export function parseVerifyEmailSentState(state: unknown): VerifyEmailSentState | null {
    if (typeof state !== 'object' || state === null) {
        return null;
    }
    const { email, reason } = state as Partial<Record<keyof VerifyEmailSentState, unknown>>;
    if (typeof email !== 'string' || !email.trim()) {
        return null;
    }
    return { email: email.trim(), reason: reason === 'login' ? 'login' : 'sign-up' };
}
