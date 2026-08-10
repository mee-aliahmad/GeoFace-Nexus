import { z } from 'zod';

export const siteSchema = z.object({
  name: z.string().min(3, 'Site name must be at least 3 characters'),
  address: z.string().min(5, 'Address is required'),
  latitude: z.coerce.number().min(-90, 'Invalid latitude').max(90, 'Invalid latitude'),
  longitude: z.coerce.number().min(-180, 'Invalid longitude').max(180, 'Invalid longitude'),
  radius: z.coerce.number().min(50, 'Minimum radius is 50m').max(500, 'Maximum radius is 500m'),
  // Holds a user id, not a name: site.supervisor_id is a FK to user.
  supervisor: z.string().min(1, 'Please select a supervisor'),
  status: z.enum(['active', 'inactive']),
});

export type SiteFormData = z.infer<typeof siteSchema>;
