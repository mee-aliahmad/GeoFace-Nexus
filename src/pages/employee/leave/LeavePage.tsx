import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FileText, Send } from 'lucide-react';
import { leaveSchema, type LeaveFormData } from '@/lib/validations/leaveSchema';
import { useAuthStore } from '@/store/authStore';
import { useLeaveStore } from '@/store/leaveStore';
import { useShiftStore } from '@/store/shiftStore';
import { Calendar } from 'lucide-react';

const statusColors: Record<string, string> = { pending: 'bg-warning/10 text-warning', approved: 'bg-secondary/10 text-secondary', rejected: 'bg-danger/10 text-danger' };

export default function LeavePage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { submitLeave, getEmployeeLeaves } = useLeaveStore();
  const { getEmployeeShifts } = useShiftStore();
  const employeeId = user?.id || 'EMP001';
  const leaves = getEmployeeLeaves(employeeId);
  const shifts = getEmployeeShifts(employeeId);
  const [tab, setTab] = useState<'request' | 'history'>('request');
  const [success, setSuccess] = useState(false);
  const { register, handleSubmit, formState: { errors }, reset } = useForm<LeaveFormData>({ resolver: zodResolver(leaveSchema) });

  const onSubmit = async (data: LeaveFormData) => {
    const shift = shifts.find((s) => s.id === data.shiftId);
    const result = await submitLeave({ employeeId, employeeName: user?.name || '', siteName: shift?.siteName || '', leaveDate: data.leaveDate, leaveType: data.leaveType, reason: data.reason, shiftId: data.shiftId });
    if (result.success) { setSuccess(true); reset(); setTimeout(() => setSuccess(false), 3000); }
  };

  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="bg-primary p-6 pb-8">
        <button onClick={() => navigate('/dashboard')} className="text-white mb-4">← Back</button>
        <h1 className="text-2xl font-bold text-white mb-1">Apply for Leave</h1>
        <p className="text-white/80 text-sm">Request time off from shift</p>
      </div>

      <div className="px-6 -mt-4">
        <div className="flex gap-2 pb-4">
          {(['request', 'history'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 rounded-lg font-semibold text-sm whitespace-nowrap transition-colors ${tab === t ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground border border-border'}`}>
              {t === 'request' ? 'New Request' : 'History'}
            </button>
          ))}
        </div>

        {tab === 'request' ? (
          <div className="space-y-4">
            <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {success && <div className="bg-secondary/10 border border-secondary/20 text-secondary text-sm rounded-xl p-3">Leave request submitted successfully!</div>}

                <div>
                  <label className="block text-sm font-semibold text-foreground mb-2">Select Shift</label>
                  <select {...register('shiftId')} className="w-full px-4 py-3 rounded-xl border border-input bg-input-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring">
                    <option value="">Select shift</option>
                    {shifts.map((s) => <option key={s.id} value={s.id}>{s.siteName} - {s.date}</option>)}
                  </select>
                  {errors.shiftId && <p className="text-danger text-xs mt-1">{errors.shiftId.message}</p>}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-foreground mb-2">Leave Date</label>
                  <input type="date" {...register('leaveDate')} className="w-full px-4 py-3 rounded-xl border border-input bg-input-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
                  {errors.leaveDate && <p className="text-danger text-xs mt-1">{errors.leaveDate.message}</p>}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-foreground mb-2">Leave Type</label>
                  <select {...register('leaveType')} className="w-full px-4 py-3 rounded-xl border border-input bg-input-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring">
                    <option value="">Select leave type</option>
                    <option value="sick">Sick Leave</option>
                    <option value="personal">Personal Leave</option>
                    <option value="emergency">Emergency</option>
                    <option value="other">Other</option>
                  </select>
                  {errors.leaveType && <p className="text-danger text-xs mt-1">{errors.leaveType.message}</p>}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-foreground mb-2">Reason</label>
                  <textarea {...register('reason')} rows={4} placeholder="Please provide a reason for your leave request..." className="w-full px-4 py-3 rounded-xl border border-input bg-input-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
                  {errors.reason && <p className="text-danger text-xs mt-1">{errors.reason.message}</p>}
                </div>

                <button type="submit" className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-colors">
                  Submit Leave Request
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-info/20 shadow-sm p-5 bg-info/5">
              <div className="flex items-start gap-3">
                <FileText className="w-5 h-5 text-info mt-0.5" />
                <div>
                  <h4 className="font-semibold text-info text-sm mb-1">Important Note</h4>
                  <p className="text-sm text-foreground">
                    Leave requests are subject to admin approval. You will be notified once your request is reviewed.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {leaves.map((l) => (
              <div key={l.id} className="bg-card rounded-2xl border border-border shadow-sm p-5">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2"><Calendar className="w-4 h-4 text-muted-foreground" /><span className="text-sm font-semibold text-foreground">{l.leaveDate}</span></div>
                  <span className={`px-2.5 py-1 text-[10px] font-semibold rounded-full capitalize ${statusColors[l.status]}`}>{l.status}</span>
                </div>
                <p className="text-xs text-muted-foreground capitalize">{l.leaveType} Leave · {l.siteName}</p>
                <p className="text-xs text-muted-foreground mt-1">{l.reason}</p>
                {l.adminRemarks && <p className="text-xs text-primary mt-2 pt-2 border-t border-border">Admin: {l.adminRemarks}</p>}
              </div>
            ))}
            {leaves.length === 0 && <div className="text-center py-12 text-muted-foreground text-sm">No leave requests</div>}
          </div>
        )}
      </div>
    </div>
  );
}
