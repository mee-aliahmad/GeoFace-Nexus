import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MapPin, Save, X } from 'lucide-react';
import { siteSchema, type SiteFormData } from '@/lib/validations/siteSchema';
import { useAuditStore } from '@/store/auditStore';

export default function AddEditSitePage() {
  const navigate = useNavigate();
  const auditLog = useAuditStore((s) => s.log);
  const { register, handleSubmit, watch, formState: { errors } } = useForm<SiteFormData>({ resolver: zodResolver(siteSchema), defaultValues: { radius: 100, status: 'active' } });
  const radius = watch('radius') || 100;

  const onSubmit = (data: SiteFormData) => { auditLog('site-created', 'Admin', data.name, 'site', `Created site. Address: ${data.address}, Radius: ${data.radius}m`); navigate('/admin/sites'); };

  return (
    <div className="max-w-4xl">
      <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">Site Information</h2>
          {[{ name: 'name' as const, label: 'Site Name', placeholder: 'e.g. City Bank HQ' }, { name: 'address' as const, label: 'Site Address', placeholder: 'Full address' }, { name: 'supervisor' as const, label: 'Supervisor / Contact', placeholder: 'Contact name or phone' }].map(({ name, label, placeholder }) => (
            <div key={name}><label className="block text-sm font-medium text-gray-700 mb-1">{label}</label><input {...register(name)} placeholder={placeholder} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />{errors[name] && <p className="text-red-500 text-xs mt-1">{errors[name]?.message}</p>}</div>
          ))}
          <div className="grid grid-cols-2 gap-3">
            {[{ name: 'latitude' as const, label: 'Latitude', placeholder: '31.5204' }, { name: 'longitude' as const, label: 'Longitude', placeholder: '74.3587' }].map(({ name, label, placeholder }) => (
              <div key={name}><label className="block text-sm font-medium text-gray-700 mb-1">{label}</label><input {...register(name)} placeholder={placeholder} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />{errors[name] && <p className="text-red-500 text-xs mt-1">{errors[name]?.message}</p>}</div>
            ))}
          </div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Geofence Radius (meters)</label><input type="range" min="50" max="500" step="10" {...register('radius')} className="w-full accent-[#1E3A8A]" /><div className="flex justify-between text-xs text-gray-500 mt-1"><span>50m</span><span className="font-semibold text-[#1E3A8A]">{radius}m</span><span>500m</span></div>{errors.radius && <p className="text-red-500 text-xs mt-1">{errors.radius.message}</p>}</div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Site Status</label><select {...register('status')} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm bg-white"><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100"><button type="button" onClick={() => navigate('/admin/sites')} className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 flex items-center gap-2 hover:bg-gray-50"><X className="w-4 h-4" />Cancel</button><button type="submit" className="px-4 py-2 bg-[#1E3A8A] text-white rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-[#1E3A8A]/90"><Save className="w-4 h-4" />Save Site</button></div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Geofence Preview</h3>
          <div className="relative bg-gray-100 rounded-xl overflow-hidden" style={{ aspectRatio: '1/1' }}>
            <div className="absolute inset-0 bg-gradient-to-br from-green-100 to-blue-100 flex items-center justify-center">
              <div className="relative flex items-center justify-center"><div className="absolute rounded-full border-2 border-[#1E3A8A] border-dashed bg-[#1E3A8A]/5" style={{ width: `${Math.min(Number(radius) * 0.8, 240)}px`, height: `${Math.min(Number(radius) * 0.8, 240)}px` }} /><div className="relative z-10 flex flex-col items-center"><div className="w-8 h-8 bg-[#1E3A8A] rounded-full flex items-center justify-center shadow-lg"><MapPin className="w-4 h-4 text-white" /></div><div className="w-1 h-3 bg-[#1E3A8A]" /></div></div>
            </div>
            <div className="absolute bottom-3 left-3 bg-white/90 px-3 py-1.5 rounded-lg text-xs font-medium text-gray-700 shadow">Radius: {radius}m</div>
          </div>
        </div>
      </form>
    </div>
  );
}
