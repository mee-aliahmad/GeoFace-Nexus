import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Save, X, Clock, User, MapPin, Bell } from 'lucide-react';
import { shiftSchema, type ShiftFormData } from '@/lib/validations/shiftSchema';
import { useShiftStore } from '@/store/shiftStore';
import { useEmployeeStore } from '@/store/employeeStore';
import { useSiteStore } from '@/store/siteStore';

export default function AssignShiftPage() {
  const employees = useEmployeeStore((s) => s.employees);
  const sites = useSiteStore((s) => s.sites);
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;
  const existing = useShiftStore((s) => (id ? s.getShiftById(id) : undefined));
  const addShift = useShiftStore((s) => s.addShift);
  const updateShift = useShiftStore((s) => s.updateShift);
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, watch, formState: { errors } } = useForm<ShiftFormData>({
    resolver: zodResolver(shiftSchema),
    // Prefill when editing; without this the edit route opened a blank form.
    defaultValues: existing
      ? { employee: existing.employeeId, site: existing.siteId, date: existing.date,
          startTime: existing.startTime, endTime: existing.endTime,
          alertCount: existing.alertCount, alertResponseTime: existing.alertResponseTime,
          notes: existing.notes ?? '' }
      : { alertCount: 3, alertResponseTime: 10 },
  });
  const w = watch();
  const hours = (() => { if (!w.startTime || !w.endTime) return null; const [sh, sm] = w.startTime.split(':').map(Number); const [eh, em] = w.endTime.split(':').map(Number); const diff = (eh * 60 + em) - (sh * 60 + sm); return diff > 0 ? (diff / 60).toFixed(1) : null; })();

  const onSubmit = async (data: ShiftFormData) => {
    setServerError('');
    // No `|| employees[0]` fallback: silently assigning the shift to whoever
    // happens to be first is worse than not assigning it at all.
    const emp = employees.find((e) => e.id === data.employee);
    const site = sites.find((s) => s.id === data.site);
    if (!emp || !site) {
      setServerError('Please select both an employee and a site');
      return;
    }

    // Awaited, and the result is checked: this previously navigated away
    // regardless, so a rejected shift looked like it had saved.
    const payload = { id: '', shiftCode: '', employeeId: emp.id, employeeName: emp.name, siteId: site.id, siteName: site.name, date: data.date, startTime: data.startTime, endTime: data.endTime, totalHours: parseFloat(hours || '0'), alertCount: data.alertCount, alertResponseTime: data.alertResponseTime, status: 'upcoming' as const, notes: data.notes };
    const result = isEdit && id ? await updateShift(id, payload) : await addShift(payload);

    if (result.success) navigate('/admin/shifts');
    else setServerError(result.error || `Could not ${isEdit ? 'update' : 'assign'} shift`);
  };

  return (
    <div className="max-w-4xl">
      <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-3 gap-6">
        <div className="col-span-2 bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">{isEdit ? 'Edit Shift' : 'Shift Assignment'}</h2>
          {serverError && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{serverError}</div>}
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Select Employee</label><select {...register('employee')} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm bg-white"><option value="">Choose employee...</option>{employees.filter((e) => e.status === 'active').map((e) => <option key={e.id} value={e.id}>{e.name} ({e.employeeCode})</option>)}</select>{errors.employee && <p className="text-red-500 text-xs mt-1">{errors.employee.message}</p>}</div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Select Site</label><select {...register('site')} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm bg-white"><option value="">Choose site...</option>{sites.filter((s) => s.status === 'active').map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>{errors.site && <p className="text-red-500 text-xs mt-1">{errors.site.message}</p>}</div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Shift Date</label><input type="date" {...register('date')} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm" />{errors.date && <p className="text-red-500 text-xs mt-1">{errors.date.message}</p>}</div>
          <div className="grid grid-cols-2 gap-4">{[{ name: 'startTime' as const, label: 'Start Time' }, { name: 'endTime' as const, label: 'End Time' }].map(({ name, label }) => (<div key={name}><label className="block text-sm font-medium text-gray-700 mb-1">{label}</label><input type="time" {...register(name)} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm" />{errors[name] && <p className="text-red-500 text-xs mt-1">{errors[name]?.message}</p>}</div>))}</div>
          <div className="grid grid-cols-2 gap-4"><div><label className="block text-sm font-medium text-gray-700 mb-1">Session Alerts</label><input type="number" {...register('alertCount')} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm" /></div><div><label className="block text-sm font-medium text-gray-700 mb-1">Response Time (min)</label><input type="number" {...register('alertResponseTime')} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm" /></div></div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Notes (Optional)</label><textarea rows={3} {...register('notes')} placeholder="Any special instructions..." className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm resize-none" /></div>
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100"><button type="button" onClick={() => navigate('/admin/shifts')} className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 flex items-center gap-2"><X className="w-4 h-4" />Cancel</button><button type="submit" className="px-4 py-2 bg-[#1E3A8A] text-white rounded-lg text-sm font-medium flex items-center gap-2"><Save className="w-4 h-4" />{isEdit ? 'Update Shift' : 'Assign Shift'}</button></div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 h-fit">
          <h3 className="font-semibold text-gray-900 mb-4">Summary</h3>
          <div className="space-y-3">{[{ icon: User, color: 'text-blue-600', label: 'Employee', value: employees.find((e) => e.id === w.employee)?.name || 'Not selected' }, { icon: MapPin, color: 'text-green-600', label: 'Site', value: sites.find((s) => s.id === w.site)?.name || 'Not selected' }, { icon: Clock, color: 'text-amber-600', label: 'Total Hours', value: hours ? `${hours} hours` : '—' }, { icon: Bell, color: 'text-red-600', label: 'Alerts', value: `${w.alertCount || 0} alerts` }].map((item) => (
            <div key={item.label} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg"><item.icon className={`w-4 h-4 ${item.color}`} /><div><p className="text-xs text-gray-500">{item.label}</p><p className="text-sm font-medium text-gray-900">{item.value}</p></div></div>
          ))}</div>
        </div>
      </form>
    </div>
  );
}
