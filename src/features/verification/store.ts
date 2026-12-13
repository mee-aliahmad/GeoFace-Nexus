import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistConfig } from '@/store/persistConfig';
import type { VerificationSession, VerificationResult, VerificationType } from './types';
import { createInitialSteps } from './types';
import type { VerificationStatusType } from '@/constants/enums';
import { api } from '@/lib/api';
import { appendBurst, type Challenge } from './challenge';

/** Mirrors CheckInResponse in backend/app/api/routes/verification.py. */
export interface CheckInResponse {
  status: 'verified' | 'failed' | 'outside_geofence';
  distanceM: number;
  matchScore: number | null;
  attendanceId: string | null;
  reason: string | null;
  /** Machine-readable cause (wrong_movement, spoof_detected, ...); null when verified. */
  failureReason: string | null;
  /** Only for wrong_movement / movement_not_held. */
  expectedSteps: string[] | null;
  observedSequence: string[] | null;
}

export interface SubmitArgs {
  /** The challenge the burst answers, and the burst itself. */
  challenge: Challenge;
  frames: Blob[];
  latitude: number;
  longitude: number;
  accuracy?: number;
  siteId: string;
  shiftId?: string;
  markType: 'check-in' | 'check-out';
}

export interface AlertResponseArgs {
  alertId: string;
  challenge: Challenge;
  frames: Blob[];
  latitude: number;
  longitude: number;
  accuracy?: number;
}

/** The subset of AlertOut the flow needs to render its verdict. */
export interface AlertVerdict {
  id: string;
  status: 'pending' | 'verified' | 'missed' | 'failed';
  locationVerified: boolean | null;
  faceVerified: boolean | null;
  livenessVerified: boolean | null;
  failureReason?: string | null;
  expectedSteps?: string[] | null;
  observedSequence?: string[] | null;
}

interface VerificationState {
  currentSession: VerificationSession | null;
  history: VerificationSession[];
  startVerification: (type: VerificationType, employeeId: string, shiftId: string, siteId: string, siteName: string) => void;
  advanceStep: (stepId: string) => void;
  failStep: (stepId: string, reason: string) => void;
  completeVerification: (success: boolean, failureReason?: string) => void;
  /** POSTs the challenge burst + position to /check-in. */
  submitToServer: (args: SubmitArgs) => Promise<{ success: boolean; error?: string; data?: CheckInResponse }>;
  /** POSTs the challenge burst + position to /alerts/{id}/respond. */
  submitAlertResponse: (args: AlertResponseArgs) => Promise<{ success: boolean; error?: string; data?: AlertVerdict }>;
  resetVerification: () => void;
  getVerificationStats: () => { verified: number; failed: number; pending: number; missed: number };
}

export const useVerificationStore = create<VerificationState>()(
  persist(
    (set, get) => ({
      currentSession: null,
      history: [],

      startVerification: (type, employeeId, shiftId, siteId, siteName) => {
        const session: VerificationSession = {
          id: `VER-${Date.now()}`,
          type,
          employeeId,
          shiftId,
          siteId,
          siteName,
          steps: createInitialSteps(),
          overallStatus: 'processing',
          startedAt: new Date().toISOString(),
        };
        set({ currentSession: session });
      },

      advanceStep: (stepId) => {
        const { currentSession } = get();
        if (!currentSession) return;
        const steps = currentSession.steps.map((step) => {
          if (step.id === stepId) {
            return { ...step, status: 'verified' as VerificationStatusType, message: `${step.label} — Passed` };
          }
          return step;
        });
        // Set next pending step to processing
        const nextPending = steps.find((s) => s.status === 'pending');
        if (nextPending) {
          nextPending.status = 'processing';
          nextPending.message = `Verifying ${nextPending.label}...`;
        }
        set({ currentSession: { ...currentSession, steps } });
      },

      failStep: (stepId, reason) => {
        const { currentSession } = get();
        if (!currentSession) return;
        const steps = currentSession.steps.map((step) => {
          if (step.id === stepId) {
            return { ...step, status: 'failed' as VerificationStatusType, message: reason };
          }
          return step;
        });
        set({ currentSession: { ...currentSession, steps, overallStatus: 'failed' } });
      },

      completeVerification: (success, failureReason) => {
        const { currentSession, history } = get();
        if (!currentSession) return;
        const result: VerificationResult = {
          success,
          locationVerified: currentSession.steps.find((s) => s.id === 'geofence')?.status === 'verified',
          livenessVerified: currentSession.steps.find((s) => s.id === 'liveness')?.status === 'verified',
          faceVerified: currentSession.steps.find((s) => s.id === 'face')?.status === 'verified',
          timestamp: new Date().toISOString(),
          failureReason,
        };
        const completedSession: VerificationSession = {
          ...currentSession,
          overallStatus: success ? 'verified' : 'failed',
          completedAt: new Date().toISOString(),
          result,
        };
        set({
          currentSession: completedSession,
          history: [completedSession, ...history],
        });
      },

      submitToServer: async ({ challenge, frames, latitude, longitude, accuracy, siteId, shiftId, markType }) => {
        // The real call. Everything before this is on-device and advisory —
        // the server re-runs every check on the burst that arrives, including
        // whether the challenge's movements happened, so this is what actually
        // creates the attendance record.
        const form = new FormData();
        appendBurst(form, challenge, frames);
        form.append(
          'location',
          JSON.stringify({ lat: latitude, lng: longitude, accuracy, timestamp: Date.now() }),
        );
        form.append('context', JSON.stringify({ siteId, shiftId }));
        form.append('mark_type', markType);

        const result = await api.postForm<CheckInResponse>('/check-in', form);
        if (!result.success || !result.data) {
          return { success: false, error: result.error ?? 'Check-in failed' };
        }
        return { success: true, data: result.data };
      },

      submitAlertResponse: async ({ alertId, challenge, frames, latitude, longitude, accuracy }) => {
        // A session alert asks the same question a check-in does — is the
        // enrolled employee still on site — so it sends the same evidence and
        // the server runs the same three checks on it. It deliberately does
        // NOT go through /check-in: an alert is not an attendance mark, and
        // posting one would overwrite the day's real check-in time.
        const form = new FormData();
        appendBurst(form, challenge, frames);
        form.append('location', JSON.stringify({ lat: latitude, lng: longitude, accuracy }));

        const result = await api.postForm<AlertVerdict>(`/alerts/${alertId}/respond`, form);
        if (!result.success || !result.data) {
          return { success: false, error: result.error ?? 'Could not submit your response' };
        }
        return { success: true, data: result.data };
      },

      resetVerification: () => {
        set({ currentSession: null });
      },

      getVerificationStats: () => {
        const { history } = get();
        return {
          verified: history.filter((s) => s.overallStatus === 'verified').length,
          failed: history.filter((s) => s.overallStatus === 'failed').length,
          pending: history.filter((s) => s.overallStatus === 'processing' || s.overallStatus === 'pending').length,
          missed: 0, // Tracked via alert store
        };
      },
    }),
    persistConfig('geoface-verification')
  )
);
