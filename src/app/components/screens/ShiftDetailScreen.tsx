import { MapPin, Clock, User, Navigation, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';

interface ShiftDetailScreenProps {
  onBack: () => void;
  onStartVerification: () => void;
}

export function ShiftDetailScreen({ onBack, onStartVerification }: ShiftDetailScreenProps) {
  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="bg-primary p-6 pb-8">
        <button onClick={onBack} className="text-white mb-4">← Back</button>
        <h1 className="text-2xl font-bold text-white mb-1">Shift Details</h1>
        <p className="text-white/80 text-sm">Complete information</p>
      </div>

      <div className="px-6 space-y-4 -mt-4">
        <Card className="border-2 border-primary/20">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="font-bold text-foreground text-lg mb-1">Central Plaza Shopping Mall</h3>
              <p className="text-sm text-muted-foreground">123 Main Street, Downtown</p>
            </div>
            <Badge variant="success">Active</Badge>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground mb-1">Date</p>
              <p className="font-semibold text-foreground">May 14, 2026</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground mb-1">Shift Hours</p>
              <p className="font-semibold text-foreground">12 hours</p>
            </div>
          </div>
        </Card>

        <Card>
          <h4 className="font-semibold text-foreground mb-3">Shift Timing</h4>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Start Time</span>
              <span className="font-semibold text-foreground">08:00 AM</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">End Time</span>
              <span className="font-semibold text-foreground">08:00 PM</span>
            </div>
          </div>
        </Card>

        <Card>
          <h4 className="font-semibold text-foreground mb-3">Assignment</h4>
          <div className="flex items-center gap-3">
            <div className="bg-primary/10 p-2 rounded-lg">
              <User className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Assigned Employee</p>
              <p className="font-semibold text-foreground">Ali Rahman</p>
            </div>
          </div>
        </Card>

        <Card>
          <h4 className="font-semibold text-foreground mb-3">Geofence Information</h4>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Allowed Radius</span>
              <span className="font-semibold text-foreground">100 meters</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Center Point</span>
              <span className="font-semibold text-foreground">Main Entrance</span>
            </div>
          </div>
        </Card>

        <Card className="bg-secondary/5 border-secondary/20">
          <h4 className="font-semibold text-foreground mb-3">Attendance Status</h4>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Check-in</span>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-secondary" />
                <span className="font-semibold text-foreground">08:02 AM</span>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Check-out</span>
              <span className="font-semibold text-muted-foreground">Not yet</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Hours Worked</span>
              <span className="font-semibold text-foreground">6h 30m</span>
            </div>
          </div>
        </Card>

        <Card>
          <h4 className="font-semibold text-foreground mb-3">Session Alerts</h4>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Total Alerts</span>
              <span className="font-semibold text-foreground">6</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-secondary" />
                <span className="text-sm text-muted-foreground">Completed</span>
              </div>
              <span className="font-semibold text-secondary">3</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-accent" />
                <span className="text-sm text-muted-foreground">Pending</span>
              </div>
              <span className="font-semibold text-accent">3</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <XCircle className="w-4 h-4 text-danger" />
                <span className="text-sm text-muted-foreground">Missed</span>
              </div>
              <span className="font-semibold text-danger">0</span>
            </div>
          </div>
        </Card>

        <Button fullWidth onClick={onStartVerification}>
          Start Attendance Verification
        </Button>
      </div>
    </div>
  );
}
