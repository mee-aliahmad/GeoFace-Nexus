import { z } from 'zod';

export const leaveSchema = z.object({
  leaveType: z.enum(['sick', 'personal', 'emergency', 'other'], { required_error: 'Please select a leave type' }),
  leaveDate: z.string().min(1, 'Leave date is required').refine((date) => {
    const selected = new Date(date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return selected >= today;
  }, 'Leave date must be today or in the future'),
  reason: z.string().min(10, 'Please provide a reason (at least 10 characters)'),
  shiftId: z.string().min(1, 'Please select a shift'),
});

export type LeaveFormData = z.infer<typeof leaveSchema>;
