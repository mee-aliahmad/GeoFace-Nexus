import { MapPin, Navigation, RefreshCw } from 'lucide-react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface GeofenceScreenProps {
  onVerify: () => void;
  onBack: () => void;
}

export function GeofenceScreen({ onVerify, onBack }: GeofenceScreenProps) {
  const isInside = true;
  const distance = 35;
  const radius = 100;

  return (
    <div className="h-screen w-full bg-background flex flex-col">
      <div className="bg-primary p-6 pb-8">
        <button onClick={onBack} className="text-white mb-4">← Back</button>
        <h1 className="text-2xl font-bold text-white">Location Verification</h1>
        <p className="text-white/80 text-sm mt-1">Central Plaza Shopping Mall</p>
      </div>

      <div className="flex-1 px-6 py-6 space-y-4">
        <Card className="aspect-square bg-muted flex items-center justify-center mb-4">
          <div className="text-center">
            <MapPin className="w-16 h-16 text-primary mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Map View</p>
          </div>
        </Card>

        <Card className={`border-2 ${isInside ? 'border-secondary bg-secondary/5' : 'border-danger bg-danger/5'}`}>
          <div className="flex items-start gap-3">
            <div className={`p-2 rounded-lg ${isInside ? 'bg-secondary/10' : 'bg-danger/10'}`}>
              <Navigation className={`w-6 h-6 ${isInside ? 'text-secondary' : 'text-danger'}`} />
            </div>
            <div className="flex-1">
              <h3 className={`font-bold mb-1 ${isInside ? 'text-secondary' : 'text-danger'}`}>
                {isInside ? 'You are inside the assigned site' : 'You are outside the assigned site'}
              </h3>
              <div className="space-y-1 text-sm text-foreground">
                <p>Distance from site: <span className="font-semibold">{distance}m</span></p>
                <p>Allowed radius: <span className="font-semibold">{radius}m</span></p>
              </div>
            </div>
          </div>
        </Card>

        <div className="bg-muted/50 rounded-xl p-4 space-y-2">
          <h4 className="font-semibold text-foreground text-sm">Location Details</h4>
          <div className="space-y-1 text-sm text-muted-foreground">
            <p>Site: Central Plaza Shopping Mall</p>
            <p>Geofence Radius: {radius}m</p>
            <p>Current Distance: {distance}m from center</p>
            <p>GPS Accuracy: High</p>
          </div>
        </div>

        <Button
          fullWidth
          variant="outline"
          size="md"
        >
          <RefreshCw className="w-5 h-5 mr-2" />
          Refresh Location
        </Button>
      </div>

      <div className="p-6 border-t border-border bg-card">
        <Button
          fullWidth
          onClick={onVerify}
          disabled={!isInside}
        >
          {isInside ? 'Start Face Verification' : 'Cannot Verify - Outside Geofence'}
        </Button>
        {!isInside && (
          <p className="text-xs text-center text-muted-foreground mt-2">
            Move inside the assigned site to mark attendance
          </p>
        )}
      </div>
    </div>
  );
}
