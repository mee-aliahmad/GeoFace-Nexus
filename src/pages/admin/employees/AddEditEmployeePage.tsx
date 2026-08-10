import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Upload, Save, X } from 'lucide-react';
import { employeeSchema, type EmployeeFormData } from '@/lib/validations/employeeSchema';
import { useEmployeeStore } from '@/store/employeeStore';
import { useSiteStore } from '@/store/siteStore';

export default function AddEditEmployeePage() {
  const employees = useEmployeeStore((s) => s.employees);
  const sites = useSiteStore((s) => s.sites);
  const createEmployee = useEmployeeStore((s) => s.create);
  const updateEmployee = useEmployeeStore((s) => s.update);
  const [serverError, setServerError] = useState('');
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;
  const existing = isEdit ? employees.find((e) => e.id === id) : null;
  const { register, handleSubmit, formState: { errors } } = useForm<EmployeeFormData>({
    resolver: zodResolver(employeeSchema),
    // employeeCode, not id: the schema expects the EMP001 form, while `id` is
    // an opaque UUID and would fail validation on every edit.
    defaultValues: existing ? { fullName: existing.name, employeeId: existing.employeeCode, email: existing.email, phone: existing.phone, designation: existing.designation, department: existing.department, password: '', assignedSiteId: existing.assignedSiteId ?? '', status: existing.status } : { status: 'active' },
  });

  const onSubmit = async (data: EmployeeFormData) => {
    setServerError('');
    const payload = {
      employeeCode: data.employeeId,
      name: data.fullName,
      email: data.email,
      phone: data.phone,
      designation: data.designation,
      department: data.department,
      status: data.status,
      assignedSiteId: data.assignedSiteId || undefined,
      // Blank means "leave the password alone" on edit, and "provision without
      // one" on create — the column is nullable by design.
      ...(data.password ? { password: data.password } : {}),
    };

    const result = isEdit && existing
      ? await updateEmployee(existing.id, payload)
      : await createEmployee(payload);

    if (result.success) navigate('/admin/employees');
    else setServerError(result.error || 'Could not save employee');
  };

  return (
    <div className="max-w-3xl">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-6">{isEdit ? 'Edit' : 'Add'} Employee</h2>
        {serverError && <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{serverError}</div>}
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
            <div><label className="block text-sm font-medium text-gray-700 mb-1">Assigned Site</label><select {...register('assignedSiteId')} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"><option value="">Unassigned</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>{errors.assignedSiteId && <p className="text-red-500 text-xs mt-1">{errors.assignedSiteId.message}</p>}</div>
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
