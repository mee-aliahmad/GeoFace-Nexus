import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Upload, Save, X } from 'lucide-react';
import { employeeSchema, type EmployeeFormData } from '@/lib/validations/employeeSchema';
import { employees } from '@/data/employees';
import { useAuditStore } from '@/store/auditStore';

export default function AddEditEmployeePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;
  const existing = isEdit ? employees.find((e) => e.id === id) : null;
  const auditLog = useAuditStore((s) => s.log);
  const { register, handleSubmit, formState: { errors } } = useForm<EmployeeFormData>({
    resolver: zodResolver(employeeSchema),
    defaultValues: existing ? { fullName: existing.name, employeeId: existing.id, email: existing.email, phone: existing.phone, designation: existing.designation, department: existing.department, password: '', status: existing.status } : { status: 'active' },
  });

  const onSubmit = (data: EmployeeFormData) => {
    auditLog(isEdit ? 'employee-updated' : 'employee-created', 'Admin', `${data.fullName} (${data.employeeId})`, 'employee', `${isEdit ? 'Updated' : 'Created'} employee. Designation: ${data.designation}, Dept: ${data.department}`);
    navigate('/admin/employees');
  };

  return (
    <div className="max-w-3xl">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-6">{isEdit ? 'Edit' : 'Add'} Employee</h2>
        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="grid grid-cols-2 gap-5">
            {[
              { name: 'fullName' as const, label: 'Full Name', placeholder: 'Enter full name' },
              { name: 'employeeId' as const, label: 'Employee ID', placeholder: 'e.g. EMP001' },
              { name: 'email' as const, label: 'Email Address', placeholder: 'employee@company.com', type: 'email' },
              { name: 'phone' as const, label: 'Phone Number', placeholder: '0300-0000000' },
            ].map(({ name, label, placeholder, type }) => (
              <div key={name}><label className="block text-sm font-medium text-gray-700 mb-1">{label}</label><input {...register(name)} type={type || 'text'} placeholder={placeholder} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />{errors[name] && <p className="text-red-500 text-xs mt-1">{errors[name]?.message}</p>}</div>
            ))}
            <div><label className="block text-sm font-medium text-gray-700 mb-1">Designation</label><select {...register('designation')} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"><option value="">Select designation</option>{['Security Guard', 'Senior Guard', 'Supervisor', 'Field Officer', 'Site Supervisor'].map((d) => <option key={d} value={d}>{d}</option>)}</select>{errors.designation && <p className="text-red-500 text-xs mt-1">{errors.designation.message}</p>}</div>
            <div><label className="block text-sm font-medium text-gray-700 mb-1">Department</label><input {...register('department')} placeholder="e.g. Security Operations" className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />{errors.department && <p className="text-red-500 text-xs mt-1">{errors.department.message}</p>}</div>
            <div><label className="block text-sm font-medium text-gray-700 mb-1">Password</label><input {...register('password')} type="password" placeholder={isEdit ? 'Leave blank to keep' : 'Set initial password'} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />{errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}</div>
            <div><label className="block text-sm font-medium text-gray-700 mb-1">Account Status</label><select {...register('status')} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
          </div>
          <div className="mt-6"><label className="block text-sm font-medium text-gray-700 mb-2">Profile Photo</label><div className="border-2 border-dashed border-gray-200 rounded-xl p-8 text-center hover:border-blue-300 transition-colors cursor-pointer"><Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" /><p className="text-sm text-gray-500">Click to upload or drag & drop</p><p className="text-xs text-gray-400 mt-1">PNG, JPG up to 5MB</p></div></div>
          <div className="flex justify-end gap-3 mt-6 pt-5 border-t border-gray-100">
            <button type="button" onClick={() => navigate('/admin/employees')} className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 flex items-center gap-2 hover:bg-gray-50"><X className="w-4 h-4" />Cancel</button>
            <button type="submit" className="px-4 py-2 bg-[#1E3A8A] text-white rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-[#1E3A8A]/90"><Save className="w-4 h-4" />Save Employee</button>
          </div>
        </form>
      </div>
    </div>
  );
}
