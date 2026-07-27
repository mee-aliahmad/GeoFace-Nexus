import { MapPin, Clock, AlertCircle, FileText, CalendarDays, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { StatusBadge } from '../ui/StatusBadge';

interface HomeScreenProps {
  onNavigate: (screen: string) => void;
}

export function HomeScreen({ onNavigate }: HomeScreenProps) {
  const currentShift = {
    site: 'Central Plaza Shopping Mall',
    time: '08:00 AM - 08:00 PM',
    status: 'active',
    location: 'inside',
    checkedIn: true,
  };

  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="px-6 pt-8 pb-6 bg-gradient-to-br from-primary to-primary/90">
        <div className="space-y-1">
          <p className="text-white/80 text-sm">Good Morning</p>
          <h1 className="text-2xl font-bold text-white">Ali Rahman</h1>
          <p className="text-white/70 text-sm">Security Guard</p>
        </div>
        <p className="text-white/60 text-sm mt-4">Wednesday, May 14, 2026</p>
      </div>

      <div className="px-6 space-y-4 -mt-4">
        <Card className="border-2 border-primary/20">
          <div className="flex items-start justify-between mb-3">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-bold text-foreground">Current Shift</h3>
                <StatusBadge status="active" />
              </div>
              <p className="text-sm text-muted-foreground">{currentShift.site}</p>
            </div>
          </div>

          <div className="space-y-2 mb-4">
            <div className="flex items-center gap-2 text-sm">
              <Clock className="w-4 h-4 text-muted-foreground" />
              <span className="text-foreground">{currentShift.time}</span>
            </div>
            <div className="flex items-center gap-2">
              {currentShift.location === 'inside' ? (
                <>
                  <CheckCircle className="w-4 h-4 text-secondary" />
                  <span className="text-sm text-secondary font-semibold">Inside Geofence</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-danger" />
                  <span className="text-sm text-danger font-semibold">Outside Assigned Site</span>
                </>
              )}
            </div>
          </div>

          {currentShift.checkedIn ? (
            <div className="bg-secondary/10 border border-secondary/20 rounded-lg p-3 mb-3">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-secondary" />
                <div>
                  <p className="text-sm font-semibold text-secondary">Checked In</p>
                  <p className="text-xs text-secondary/80">Today at 08:02 AM</p>
                </div>
              </div>
            </div>
          ) : null}

          <Button
            fullWidth
            variant={currentShift.checkedIn ? 'danger' : 'primary'}
            onClick={() => onNavigate('geofence')}
            disabled={currentShift.location !== 'inside'}
          >
            {currentShift.checkedIn ? 'Mark Check-Out' : 'Mark Check-In'}
          </Button>

          {currentShift.location !== 'inside' && !currentShift.checkedIn && (
            <p className="text-xs text-center text-muted-foreground mt-2">
              Move inside the assigned site to mark attendance
            </p>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-foreground">Today's Session Alerts</h3>
            <Badge variant="warning">3 of 6</Badge>
          </div>
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-sm text-muted-foreground">3 completed • 3 pending</p>
            <div className="flex gap-1 mt-2">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className={`h-1.5 flex-1 rounded-full ${
                    i <= 3 ? 'bg-secondary' : 'bg-muted'
                  }`}
                />
              ))}
            </div>
          </div>
        </Card>

        <Card className="bg-muted/30">
          <div className="aspect-video bg-muted rounded-lg flex items-center justify-center mb-2">
            <MapPin className="w-8 h-8 text-muted-foreground" />
          </div>
          <p className="text-sm text-muted-foreground text-center">Site Location Preview</p>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Card onClick={() => onNavigate('leave')} className="hover:shadow-md transition-shadow cursor-pointer">
            <div className="flex flex-col items-center gap-2 py-2">
              <div className="bg-info/10 p-3 rounded-xl">
                <CalendarDays className="w-6 h-6 text-info" />
              </div>
              <span className="text-sm font-semibold text-foreground">Apply Leave</span>
            </div>
          </Card>

          <Card onClick={() => onNavigate('incident')} className="hover:shadow-md transition-shadow cursor-pointer">
            <div className="flex flex-col items-center gap-2 py-2">
              <div className="bg-danger/10 p-3 rounded-xl">
                <AlertCircle className="w-6 h-6 text-danger" />
              </div>
              <span className="text-sm font-semibold text-foreground">Report Incident</span>
            </div>
          </Card>
        </div>

        <Card onClick={() => onNavigate('shift-detail')}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-primary/10 p-2 rounded-lg">
                <FileText className="w-5 h-5 text-primary" />
              </div>
              <span className="font-semibold text-foreground">View Shift Details</span>
            </div>
            <span className="text-muted-foreground">›</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
