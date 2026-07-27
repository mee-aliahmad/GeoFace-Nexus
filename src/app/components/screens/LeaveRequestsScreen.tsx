import { Calendar, FileText } from 'lucide-react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';

export function LeaveRequestsScreen() {
  const leaves = [
    {
      id: 1,
      shift: 'Central Plaza Mall',
      date: 'May 20, 2026',
      type: 'Sick Leave',
      reason: 'Medical appointment',
      status: 'pending',
      remarks: null,
    },
    {
      id: 2,
      shift: 'Tech Park Office',
      date: 'May 10, 2026',
      type: 'Personal Leave',
      reason: 'Family event',
      status: 'approved',
      remarks: 'Approved by manager',
    },
    {
      id: 3,
      shift: 'Industrial Zone',
      date: 'May 5, 2026',
      type: 'Emergency',
      reason: 'Personal emergency',
      status: 'rejected',
      remarks: 'Insufficient notice period',
    },
  ];

  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="bg-primary p-6 pb-8">
        <h1 className="text-2xl font-bold text-white mb-1">Leave Requests</h1>
        <p className="text-white/80 text-sm">Your leave history</p>
      </div>

      <div className="px-6 space-y-3 -mt-4 pb-6">
        {leaves.map((leave) => (
          <Card key={leave.id}>
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="font-bold text-foreground mb-1">{leave.shift}</h3>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="w-4 h-4" />
                  <span>{leave.date}</span>
                </div>
              </div>
              <Badge
                variant={
                  leave.status === 'approved'
                    ? 'success'
                    : leave.status === 'rejected'
                    ? 'danger'
                    : 'warning'
                }
              >
                {leave.status.charAt(0).toUpperCase() + leave.status.slice(1)}
              </Badge>
            </div>

            <div className="space-y-2 mb-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Leave Type</span>
                <span className="font-semibold text-foreground">{leave.type}</span>
              </div>
              <div className="flex items-start justify-between text-sm">
                <span className="text-muted-foreground">Reason</span>
                <span className="font-semibold text-foreground text-right max-w-[60%]">{leave.reason}</span>
              </div>
            </div>

            {leave.remarks && (
              <div className={`rounded-lg p-3 ${
                leave.status === 'approved' ? 'bg-secondary/10' : 'bg-danger/10'
              }`}>
                <p className="text-xs text-muted-foreground mb-1">Admin Remarks</p>
                <p className="text-sm font-semibold text-foreground">{leave.remarks}</p>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
