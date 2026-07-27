import { WifiOff, MapPin, Camera, AlertCircle, Signal } from 'lucide-react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

export function NoInternetError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="h-screen w-full bg-background flex items-center justify-center px-6">
      <div className="text-center">
        <div className="bg-muted/50 p-6 rounded-full inline-flex mb-4">
          <WifiOff className="w-16 h-16 text-muted-foreground" />
        </div>
        <h2 className="text-xl font-bold text-foreground mb-2">No Internet Connection</h2>
        <p className="text-sm text-muted-foreground mb-6 max-w-xs mx-auto">
          Please check your internet connection and try again
        </p>
        <Button onClick={onRetry}>Retry</Button>
      </div>
    </div>
  );
}

export function LocationPermissionDenied({ onSettings }: { onSettings: () => void }) {
  return (
    <div className="h-screen w-full bg-background flex items-center justify-center px-6">
      <Card className="text-center py-8">
        <div className="bg-danger/10 p-6 rounded-full inline-flex mb-4">
          <MapPin className="w-16 h-16 text-danger" />
        </div>
        <h2 className="text-xl font-bold text-foreground mb-2">Location Access Denied</h2>
        <p className="text-sm text-muted-foreground mb-6 max-w-xs mx-auto">
          Location permission is required to verify your attendance at the assigned site
        </p>
        <Button onClick={onSettings}>Open Settings</Button>
      </Card>
    </div>
  );
}

export function CameraPermissionDenied({ onSettings }: { onSettings: () => void }) {
  return (
    <div className="h-screen w-full bg-background flex items-center justify-center px-6">
      <Card className="text-center py-8">
        <div className="bg-danger/10 p-6 rounded-full inline-flex mb-4">
          <Camera className="w-16 h-16 text-danger" />
        </div>
        <h2 className="text-xl font-bold text-foreground mb-2">Camera Access Denied</h2>
        <p className="text-sm text-muted-foreground mb-6 max-w-xs mx-auto">
          Camera permission is required for face verification and liveness detection
        </p>
        <Button onClick={onSettings}>Open Settings</Button>
      </Card>
    </div>
  );
}

export function GPSAccuracyWeak({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="h-screen w-full bg-background flex items-center justify-center px-6">
      <Card className="text-center py-8">
        <div className="bg-accent/10 p-6 rounded-full inline-flex mb-4">
          <Signal className="w-16 h-16 text-accent" />
        </div>
        <h2 className="text-xl font-bold text-foreground mb-2">Weak GPS Signal</h2>
        <p className="text-sm text-muted-foreground mb-6 max-w-xs mx-auto">
          GPS accuracy is too low for verification. Please move to an open area and try again
        </p>
        <Button onClick={onRetry}>Retry</Button>
      </Card>
    </div>
  );
}

export function ServerError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="h-screen w-full bg-background flex items-center justify-center px-6">
      <Card className="text-center py-8">
        <div className="bg-danger/10 p-6 rounded-full inline-flex mb-4">
          <AlertCircle className="w-16 h-16 text-danger" />
        </div>
        <h2 className="text-xl font-bold text-foreground mb-2">Server Error</h2>
        <p className="text-sm text-muted-foreground mb-6 max-w-xs mx-auto">
          We're experiencing technical difficulties. Please try again later
        </p>
        <Button onClick={onRetry}>Try Again</Button>
      </Card>
    </div>
  );
}
