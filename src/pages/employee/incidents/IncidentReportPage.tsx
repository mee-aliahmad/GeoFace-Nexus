import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Send, Camera } from 'lucide-react';
import { incidentSchema, type IncidentFormData } from '@/lib/validations/incidentSchema';
import { useAuthStore } from '@/store/authStore';
import { useIncidentStore } from '@/store/incidentStore';
import { useShiftStore } from '@/store/shiftStore';

export default function IncidentReportPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { submitIncident } = useIncidentStore();
  const getActiveShift = useShiftStore((s) => s.getActiveShift);
  const shift = getActiveShift(user?.id || 'EMP001');
  const [success, setSuccess] = useState(false);
  const { register, handleSubmit, formState: { errors }, reset } = useForm<IncidentFormData>({ resolver: zodResolver(incidentSchema) });

  const onSubmit = (data: IncidentFormData) => {
    const now = new Date();
    submitIncident({ ...data, employeeId: user?.id || 'EMP001', employeeName: user?.name || '', siteId: shift?.siteId || '', siteName: shift?.siteName || 'Unknown', date: now.toISOString().split('T')[0], time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, hasPhoto: false });
    setSuccess(true); reset(); setTimeout(() => navigate('/incidents'), 2000);
  };

  return (
    <div className="h-full flex flex-col">
      <div className="bg-gradient-to-br from-danger to-red-700 px-6 pt-12 pb-6">
        <button onClick={() => navigate('/incidents')} className="text-white/70 mb-3 flex items-center gap-1 text-sm"><ArrowLeft className="w-4 h-4" /> Back</button>
        <h1 className="text-2xl font-bold text-white">Report Incident</h1>
        <p className="text-white/70 text-sm mt-1">Site: {shift?.siteName || 'Select during shift'}</p>
      </div>
      <div className="px-6 py-6 flex-1 overflow-y-auto pb-24">
        {success && <div className="bg-secondary/10 border border-secondary/20 text-secondary text-sm rounded-xl p-3 mb-4">Incident reported successfully! Redirecting...</div>}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div><label className="block text-sm font-medium text-foreground mb-1.5">Title</label><input {...register('title')} placeholder="Brief incident title" className="w-full px-4 py-3 border border-border rounded-xl text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary" />{errors.title && <p className="text-danger text-xs mt-1">{errors.title.message}</p>}</div>
          <div><label className="block text-sm font-medium text-foreground mb-1.5">Severity</label><select {...register('severity')} className="w-full px-4 py-3 border border-border rounded-xl text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary"><option value="">Select severity</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select>{errors.severity && <p className="text-danger text-xs mt-1">{errors.severity.message}</p>}</div>
          <div><label className="block text-sm font-medium text-foreground mb-1.5">Description</label><textarea {...register('description')} rows={4} placeholder="Describe the incident in detail..." className="w-full px-4 py-3 border border-border rounded-xl text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary resize-none" />{errors.description && <p className="text-danger text-xs mt-1">{errors.description.message}</p>}</div>
          <div className="border-2 border-dashed border-border rounded-xl p-6 text-center cursor-pointer hover:border-primary/30 transition-colors"><Camera className="w-8 h-8 text-muted-foreground mx-auto mb-2" /><p className="text-sm text-muted-foreground">Tap to attach photo evidence</p><p className="text-xs text-muted-foreground mt-1">Optional · PNG, JPG</p></div>
          <button type="submit" className="w-full py-3 bg-danger text-white rounded-xl font-semibold hover:bg-danger/90 transition-colors flex items-center justify-center gap-2"><Send className="w-4 h-4" /> Submit Report</button>
        </form>
      </div>
    </div>
  );
}
