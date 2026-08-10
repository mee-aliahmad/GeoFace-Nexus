import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MapPin, Save, X } from 'lucide-react';
import { siteSchema, type SiteFormData } from '@/lib/validations/siteSchema';
import { useSiteStore } from '@/store/siteStore';
import { useEmployeeStore } from '@/store/employeeStore';
import { GeofenceMap } from '@/components/GeofenceMap';

export default function AddEditSitePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;
  const existing = useSiteStore((s) => (id ? s.getById(id) : undefined));
  const createSite = useSiteStore((s) => s.create);
  const updateSite = useSiteStore((s) => s.update);
  const employees = useEmployeeStore((s) => s.employees);
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<SiteFormData>({
    resolver: zodResolver(siteSchema),
    // Prefill on edit; the page previously always opened blank because there
    // was no edit route and nothing loaded the existing record.
    defaultValues: existing
      ? { name: existing.name, address: existing.address ?? '', latitude: existing.latitude,
          longitude: existing.longitude, radius: existing.radius ?? 100,
          supervisor: existing.supervisorId ?? '', status: existing.status }
      : { radius: 100, status: 'active' },
  });
  const w = watch();
  const radius = w.radius || 100;

  const onSubmit = async (data: SiteFormData) => {
    setServerError('');
    const payload = {
      name: data.name,
      address: data.address,
      latitude: data.latitude,
      longitude: data.longitude,
      radius: data.radius,
      status: data.status,
      supervisorId: data.supervisor || undefined,
    };
    const result = isEdit && id
      ? await updateSite(id, payload)
      : await createSite(payload);

    if (result.success) navigate('/admin/sites');
    else setServerError(result.error || `Could not ${isEdit ? 'update' : 'create'} site`);
  };

  return (
    <div className="max-w-4xl">
      <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">{isEdit ? 'Edit' : 'Add'} Site</h2>
          {serverError && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{serverError}</div>}
          {[{ name: 'name' as const, label: 'Site Name', placeholder: 'e.g. City Bank HQ' }, { name: 'address' as const, label: 'Site Address', placeholder: 'Full address' }].map(({ name, label, placeholder }) => (
            <div key={name}><label className="block text-sm font-medium text-gray-700 mb-1">{label}</label><input {...register(name)} placeholder={placeholder} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />{errors[name] && <p className="text-red-500 text-xs mt-1">{errors[name]?.message}</p>}</div>
          ))}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Supervisor</label>
            <select {...register('supervisor')} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">Select supervisor</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.employeeCode})</option>)}
            </select>
            {errors.supervisor && <p className="text-red-500 text-xs mt-1">{errors.supervisor.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[{ name: 'latitude' as const, label: 'Latitude', placeholder: '31.5204' }, { name: 'longitude' as const, label: 'Longitude', placeholder: '74.3587' }].map(({ name, label, placeholder }) => (
              <div key={name}><label className="block text-sm font-medium text-gray-700 mb-1">{label}</label><input {...register(name)} placeholder={placeholder} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />{errors[name] && <p className="text-red-500 text-xs mt-1">{errors[name]?.message}</p>}</div>
            ))}
          </div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Geofence Radius (meters)</label><input type="range" min="50" max="500" step="10" {...register('radius')} className="w-full accent-[#1E3A8A]" /><div className="flex justify-between text-xs text-gray-500 mt-1"><span>50m</span><span className="font-semibold text-[#1E3A8A]">{radius}m</span><span>500m</span></div>{errors.radius && <p className="text-red-500 text-xs mt-1">{errors.radius.message}</p>}</div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Site Status</label><select {...register('status')} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm bg-white"><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100"><button type="button" onClick={() => navigate('/admin/sites')} className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 flex items-center gap-2 hover:bg-gray-50"><X className="w-4 h-4" />Cancel</button><button type="submit" disabled={isSubmitting} className="px-4 py-2 bg-[#1E3A8A] text-white rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-[#1E3A8A]/90 disabled:opacity-60"><Save className="w-4 h-4" />{isSubmitting ? 'Saving...' : isEdit ? 'Update Site' : 'Save Site'}</button></div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 h-fit">
          <h3 className="font-semibold text-gray-900 mb-1">Geofence Preview</h3>
          <p className="text-xs text-gray-500 mb-4">The pin and circle follow the coordinates and radius as you type.</p>
          {/* Real map: the previous version drew a decorative circle whose size
              was the radius in *pixels*, so it never showed the actual area. */}
          <GeofenceMap
            latitude={Number(w.latitude)}
            longitude={Number(w.longitude)}
            radius={Number(radius)}
            label={w.name || 'New site'}
            className="w-full aspect-square"
          />
          <div className="mt-3 flex items-center justify-between text-xs text-gray-600">
            <span className="inline-flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-[#1E3A8A]" />Radius: <span className="font-semibold text-[#1E3A8A]">{radius}m</span></span>
            {Number.isFinite(Number(w.latitude)) && Number.isFinite(Number(w.longitude)) && w.latitude && w.longitude
              ? <span className="font-mono">{Number(w.latitude).toFixed(5)}, {Number(w.longitude).toFixed(5)}</span>
              : <span className="text-gray-400">No coordinates yet</span>}
          </div>
        </div>
      </form>
    </div>
  );
}
