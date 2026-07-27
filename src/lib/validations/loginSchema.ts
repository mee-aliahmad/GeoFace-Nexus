import { z } from 'zod';

export const employeeLoginSchema = z.object({
  employeeId: z.string().min(3, 'Employee ID must be at least 3 characters'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export type EmployeeLoginFormData = z.infer<typeof employeeLoginSchema>;

export const adminLoginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export type AdminLoginFormData = z.infer<typeof adminLoginSchema>;
