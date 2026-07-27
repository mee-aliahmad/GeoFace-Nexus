import { CheckCircle, XCircle, MapPin, Eye, User, Clock } from 'lucide-react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface VerificationResultScreenProps {
  success: boolean;
  onContinue: () => void;
  onRetry?: () => void;
}

export function VerificationResultScreen({ success, onContinue, onRetry }: VerificationResultScreenProps) {
  if (success) {
    return (
      <div className="h-screen w-full bg-background flex flex-col items-center justify-center px-6 pb-24">
        <div className="w-full max-w-sm space-y-6">
          <div className="text-center">
            <div className="inline-flex p-6 bg-secondary/10 rounded-full mb-4">
              <CheckCircle className="w-20 h-20 text-secondary" strokeWidth={2} />
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-2">Attendance Verified!</h1>
            <p className="text-muted-foreground">Your check-in has been recorded successfully</p>
          </div>

          <Card>
            <div className="space-y-3">
              <div className="flex items-center gap-3 pb-3 border-b border-border">
                <div className="bg-secondary/10 p-2 rounded-lg">
                  <CheckCircle className="w-5 h-5 text-secondary" />
                </div>
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground">Verification Status</p>
                  <p className="font-semibold text-foreground">All Checks Passed</p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-secondary" />
                    <span className="text-sm text-foreground">Location Verified</span>
                  </div>
                  <CheckCircle className="w-5 h-5 text-secondary" />
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-secondary" />
                    <span className="text-sm text-foreground">Liveness Verified</span>
                  </div>
                  <CheckCircle className="w-5 h-5 text-secondary" />
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-secondary" />
                    <span className="text-sm text-foreground">Face Verified</span>
                  </div>
                  <CheckCircle className="w-5 h-5 text-secondary" />
                </div>
              </div>
            </div>
          </Card>

          <Card className="bg-muted/50">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Check-in Time</span>
                <span className="font-semibold text-foreground">08:02 AM</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Site</span>
                <span className="font-semibold text-foreground">Central Plaza Mall</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Date</span>
                <span className="font-semibold text-foreground">May 14, 2026</span>
              </div>
            </div>
          </Card>

          <Button fullWidth onClick={onContinue}>
            Go to Home
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-background flex flex-col items-center justify-center px-6 pb-24">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <div className="inline-flex p-6 bg-danger/10 rounded-full mb-4">
            <XCircle className="w-20 h-20 text-danger" strokeWidth={2} />
          </div>
          <h1 className="text-2xl font-bold text-foreground mb-2">Verification Failed</h1>
          <p className="text-muted-foreground">We couldn't verify your attendance</p>
        </div>

        <Card className="border-2 border-danger/20 bg-danger/5">
          <div className="flex items-start gap-3">
            <XCircle className="w-5 h-5 text-danger mt-0.5" />
            <div>
              <h4 className="font-semibold text-danger mb-1">Reason for Failure</h4>
              <p className="text-sm text-foreground">Face not matched with enrolled profile</p>
            </div>
          </div>
        </Card>

        <Card>
          <h4 className="font-semibold text-foreground mb-3">Possible Issues</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>• Poor lighting conditions</li>
            <li>• Face partially covered</li>
            <li>• Multiple faces detected</li>
            <li>• Camera quality issues</li>
          </ul>
        </Card>

        <div className="space-y-3">
          {onRetry && (
            <Button fullWidth onClick={onRetry}>
              Retry Verification
            </Button>
          )}
          <Button fullWidth variant="outline" onClick={onContinue}>
            Contact Admin
          </Button>
        </div>
      </div>
    </div>
  );
}
