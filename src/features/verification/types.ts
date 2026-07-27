import type { VerificationStatusType } from '@/constants/enums';

export type VerificationType = 'check-in' | 'check-out' | 'session-alert';

export interface VerificationStep {
  id: string;
  label: string;
  status: VerificationStatusType;
  message?: string;
}

export interface VerificationSession {
  id: string;
  type: VerificationType;
  employeeId: string;
  shiftId: string;
  siteId: string;
  siteName: string;
  steps: VerificationStep[];
  overallStatus: VerificationStatusType;
  startedAt: string;
  completedAt?: string;
  result?: VerificationResult;
}

export interface VerificationResult {
  success: boolean;
  locationVerified: boolean;
  livenessVerified: boolean;
  faceVerified: boolean;
  timestamp: string;
  failureReason?: string;
}

export function createInitialSteps(): VerificationStep[] {
  return [
    { id: 'geofence', label: 'Location Verification', status: 'pending', message: 'Waiting to verify location...' },
    { id: 'liveness', label: 'Liveness Detection', status: 'pending', message: 'Waiting to check liveness...' },
    { id: 'face', label: 'Face Recognition', status: 'pending', message: 'Waiting to verify identity...' },
  ];
}
