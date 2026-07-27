import { z } from 'zod';

export const shiftSchema = z.object({
  employee: z.string().min(1, 'Please select an employee'),
  site: z.string().min(1, 'Please select a site'),
  date: z.string().min(1, 'Shift date is required').refine((date) => {
    const selected = new Date(date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return selected >= today;
  }, 'Shift date must be today or in the future'),
  startTime: z.string().min(1, 'Start time is required'),
  endTime: z.string().min(1, 'End time is required'),
  alertCount: z.coerce.number().min(0, 'Min 0 alerts').max(20, 'Max 20 alerts'),
  alertResponseTime: z.coerce.number().min(1, 'Min 1 minute').max(60, 'Max 60 minutes'),
  notes: z.string().optional(),
}).refine((data) => {
  if (data.startTime && data.endTime) {
    return data.endTime > data.startTime;
  }
  return true;
}, { message: 'End time must be after start time', path: ['endTime'] });

export type ShiftFormData = z.infer<typeof shiftSchema>;
