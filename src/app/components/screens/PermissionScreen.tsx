import { MapPin, Camera } from 'lucide-react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface PermissionScreenProps {
  onContinue: () => void;
}

export function PermissionScreen({ onContinue }: PermissionScreenProps) {
  return (
    <div className="h-screen w-full bg-background flex flex-col">
      <div className="flex-1 flex flex-col px-6 pt-12 pb-24">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Permissions Required</h1>
          <p className="text-muted-foreground">We need access to verify your attendance</p>
        </div>

        <div className="flex-1 space-y-4">
          <Card>
            <div className="flex gap-4">
              <div className="bg-primary/10 p-3 rounded-xl h-fit">
                <MapPin className="w-6 h-6 text-primary" />
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-foreground mb-1">Location Access</h3>
                <p className="text-sm text-muted-foreground">
                  Used to verify you are at your assigned site during check-in and random alerts
                </p>
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex gap-4">
              <div className="bg-primary/10 p-3 rounded-xl h-fit">
                <Camera className="w-6 h-6 text-primary" />
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-foreground mb-1">Camera Access</h3>
                <p className="text-sm text-muted-foreground">
                  Used for face recognition and liveness verification to confirm your identity
                </p>
              </div>
            </div>
          </Card>

          <Card className="bg-muted/50">
            <p className="text-sm text-muted-foreground">
              🔒 <span className="font-semibold">Privacy Notice:</span> Verification is only used for attendance and shift alerts. Your data is securely stored and never shared.
            </p>
          </Card>
        </div>

        <Button fullWidth onClick={onContinue}>
          Continue
        </Button>
      </div>
    </div>
  );
}
