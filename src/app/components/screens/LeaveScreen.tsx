import { Calendar, FileText } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Card } from '../ui/Card';

interface LeaveScreenProps {
  onBack: () => void;
  onSubmit: () => void;
}

export function LeaveScreen({ onBack, onSubmit }: LeaveScreenProps) {
  const [leaveType, setLeaveType] = useState('');
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');

  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="bg-primary p-6 pb-8">
        <button onClick={onBack} className="text-white mb-4">← Back</button>
        <h1 className="text-2xl font-bold text-white mb-1">Apply for Leave</h1>
        <p className="text-white/80 text-sm">Request time off from shift</p>
      </div>

      <div className="px-6 space-y-4 -mt-4">
        <Card>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">Select Shift</label>
              <select className="w-full px-4 py-3 rounded-xl border border-input bg-input-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring">
                <option>Central Plaza Mall - May 15, 2026</option>
                <option>Tech Park Office - May 16, 2026</option>
                <option>Industrial Zone - May 17, 2026</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">Leave Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-input bg-input-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">Leave Type</label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-input bg-input-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Select leave type</option>
                <option value="sick">Sick Leave</option>
                <option value="personal">Personal Leave</option>
                <option value="emergency">Emergency</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">Reason</label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={4}
                placeholder="Please provide a reason for your leave request..."
                className="w-full px-4 py-3 rounded-xl border border-input bg-input-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
              />
            </div>
          </div>
        </Card>

        <Card className="bg-info/5 border-info/20">
          <div className="flex items-start gap-3">
            <FileText className="w-5 h-5 text-info mt-0.5" />
            <div>
              <h4 className="font-semibold text-info text-sm mb-1">Important Note</h4>
              <p className="text-sm text-foreground">
                Leave requests are subject to admin approval. You will be notified once your request is reviewed.
              </p>
            </div>
          </div>
        </Card>

        <Button fullWidth onClick={onSubmit}>
          Submit Leave Request
        </Button>
      </div>
    </div>
  );
}
