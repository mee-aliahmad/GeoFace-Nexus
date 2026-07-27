import { AlertCircle, Clock, MapPin } from 'lucide-react';
import { useState, useEffect } from 'react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface SessionAlertScreenProps {
  onRespond: () => void;
  onBack: () => void;
}

export function SessionAlertScreen({ onRespond, onBack }: SessionAlertScreenProps) {
  const [timeLeft, setTimeLeft] = useState(600);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  return (
    <div className="h-screen w-full bg-background flex flex-col">
      <div className="bg-accent p-6 pb-8">
        <button onClick={onBack} className="text-white mb-4">← Back</button>
        <div className="flex items-center gap-3">
          <div className="bg-white/20 p-2 rounded-lg">
            <AlertCircle className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Session Alert</h1>
            <p className="text-white/90 text-sm">Verification Required</p>
          </div>
        </div>
      </div>

      <div className="flex-1 px-6 py-6 space-y-4">
        <Card className="border-2 border-accent bg-accent/5">
          <div className="text-center mb-4">
            <p className="text-muted-foreground text-sm mb-2">Time Remaining</p>
            <div className="text-5xl font-bold text-accent tabular-nums">
              {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
            </div>
          </div>
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-sm text-foreground">
              Please verify your presence within the time limit to confirm you are still at your assigned location.
            </p>
          </div>
        </Card>

        <Card>
          <h4 className="font-semibold text-foreground mb-3">Alert Details</h4>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Alert Time</span>
              <span className="font-semibold text-foreground">02:30 PM</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Response Deadline</span>
              <span className="font-semibold text-accent">02:40 PM</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Shift</span>
              <span className="font-semibold text-foreground">Day Shift</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Site</span>
              <span className="font-semibold text-foreground">Central Plaza Mall</span>
            </div>
          </div>
        </Card>

        <Card className="bg-muted/50">
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-primary mt-0.5" />
            <div>
              <h4 className="font-semibold text-foreground text-sm mb-1">What happens next?</h4>
              <p className="text-sm text-muted-foreground">
                You'll be asked to verify your location and complete face recognition to confirm your presence.
              </p>
            </div>
          </div>
        </Card>
      </div>

      <div className="p-6 border-t border-border bg-card">
        <Button fullWidth onClick={onRespond}>
          <AlertCircle className="w-5 h-5 mr-2" />
          Respond Now
        </Button>
        <p className="text-xs text-center text-muted-foreground mt-3">
          Missing this alert may affect your attendance record
        </p>
      </div>
    </div>
  );
}
