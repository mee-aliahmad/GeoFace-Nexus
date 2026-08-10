import { z } from 'zod';

export const employeeSchema = z.object({
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  employeeId: z.string().regex(/^EMP\d{3}$/, 'Employee ID must follow format EMP001'),
  email: z.string().email('Please enter a valid email address'),
  phone: z.string().min(11, 'Please enter a valid phone number').regex(/^0\d{2,3}-?\d{7}$/, 'Phone format: 0300-1234567'),
  designation: z.string().min(1, 'Please select a designation'),
  department: z.string().min(1, 'Department is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').optional().or(z.literal('')),
  assignedSiteId: z.string().optional().or(z.literal('')),
  status: z.enum(['active', 'inactive']),
});

export type EmployeeFormData = z.infer<typeof employeeSchema>;
