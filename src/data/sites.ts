import type { Site } from '@/types';

export const sites: Site[] = [
  { id: 'S001', name: 'City Bank HQ', address: 'Mall Road, Lahore', latitude: 31.5204, longitude: 74.3587, radius: 100, supervisor: 'Mr. Irfan (0300-1111111)', status: 'active', employeeCount: 5 },
  { id: 'S002', name: 'Gulberg Mall', address: 'Gulberg III, Lahore', latitude: 31.5012, longitude: 74.3428, radius: 150, supervisor: 'Mr. Asim (0301-2222222)', status: 'active', employeeCount: 8 },
  { id: 'S003', name: 'DHA Warehouse', address: 'DHA Phase 6, Lahore', latitude: 31.4739, longitude: 74.4116, radius: 200, supervisor: 'Mr. Naveed (0333-3333333)', status: 'active', employeeCount: 3 },
  { id: 'S004', name: 'Askari Tower', address: 'Askari 11, Rawalpindi', latitude: 33.6844, longitude: 73.0479, radius: 80, supervisor: 'Mr. Tahir (0321-4444444)', status: 'active', employeeCount: 6 },
  { id: 'S005', name: 'Plaza Hotel', address: 'Shahrah-e-Quaid, Karachi', latitude: 24.8607, longitude: 67.0011, radius: 120, supervisor: 'Mr. Saeed (0345-5555555)', status: 'inactive', employeeCount: 4 },
  { id: 'S006', name: 'Expo Center', address: 'Johar Town, Lahore', latitude: 31.4629, longitude: 74.2688, radius: 300, supervisor: 'Ms. Amna (0311-6666666)', status: 'active', employeeCount: 12 },
  { id: 'S007', name: 'Tech Park Office Complex', address: 'Blue Area, Islamabad', latitude: 33.7294, longitude: 73.0931, radius: 100, supervisor: 'Mr. Usman (0312-7777777)', status: 'active', employeeCount: 7 },
  { id: 'S008', name: 'Central Plaza Shopping Mall', address: 'Fortress Stadium, Lahore', latitude: 31.5100, longitude: 74.3500, radius: 100, supervisor: 'Mr. Waqas (0323-8888888)', status: 'active', employeeCount: 10 },
];
