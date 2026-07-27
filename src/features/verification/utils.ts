import type { VerificationStatusType } from '@/constants/enums';
import type { VerificationResult } from './types';

const statusColors: Record<VerificationStatusType, string> = {
  pending: 'text-muted-foreground bg-muted',
  processing: 'text-info bg-info/10',
  verified: 'text-secondary bg-secondary/10',
  failed: 'text-danger bg-danger/10',
};

export function getVerificationStatusColor(status: VerificationStatusType): string {
  return statusColors[status] || statusColors.pending;
}

export function getVerificationStatusLabel(status: VerificationStatusType): string {
  const labels: Record<VerificationStatusType, string> = {
    pending: 'Pending',
    processing: 'Processing',
    verified: 'Verified',
    failed: 'Failed',
  };
  return labels[status] || 'Unknown';
}

export function formatVerificationResult(result: VerificationResult): string {
  if (result.success) {
    return 'All verification checks passed successfully';
  }
  return result.failureReason || 'Verification failed — please try again';
}

export function getProcessingMessage(stepId: string): string {
  const messages: Record<string, string> = {
    geofence: 'Verifying Location...',
    liveness: 'Checking Liveness...',
    face: 'Verifying Identity...',
  };
  return messages[stepId] || 'Processing...';
}

export function getSuccessMessage(stepId: string): string {
  const messages: Record<string, string> = {
    geofence: 'Location Verified',
    liveness: 'Liveness Confirmed',
    face: 'Identity Verified',
  };
  return messages[stepId] || 'Verified';
}

export function canStartVerification(isLoggedIn: boolean, hasActiveShift: boolean): { allowed: boolean; reason?: string } {
  if (!isLoggedIn) return { allowed: false, reason: 'You must be logged in to verify' };
  if (!hasActiveShift) return { allowed: false, reason: 'No active shift found' };
  return { allowed: true };
}
