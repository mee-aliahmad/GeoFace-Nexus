import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistConfig } from '@/store/persistConfig';
import type { VerificationSession, VerificationResult, VerificationType } from './types';
import { createInitialSteps } from './types';
import type { VerificationStatusType } from '@/constants/enums';

interface VerificationState {
  currentSession: VerificationSession | null;
  history: VerificationSession[];
  startVerification: (type: VerificationType, employeeId: string, shiftId: string, siteId: string, siteName: string) => void;
  advanceStep: (stepId: string) => void;
  failStep: (stepId: string, reason: string) => void;
  completeVerification: (success: boolean, failureReason?: string) => void;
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
