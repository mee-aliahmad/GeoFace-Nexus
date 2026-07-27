import { z } from 'zod';

export const incidentSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters'),
  description: z.string().min(20, 'Description must be at least 20 characters'),
  severity: z.enum(['low', 'medium', 'high', 'critical'], { required_error: 'Please select a severity level' }),
});

export type IncidentFormData = z.infer<typeof incidentSchema>;
