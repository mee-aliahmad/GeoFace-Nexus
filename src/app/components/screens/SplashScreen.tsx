import { Shield } from 'lucide-react';
import { useEffect } from 'react';

interface SplashScreenProps {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onComplete();
    }, 2500);
    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div className="h-screen w-full bg-gradient-to-br from-primary via-primary/95 to-primary/80 flex flex-col items-center justify-center px-6">
      <div className="flex flex-col items-center gap-8 animate-fade-in">
        <div className="relative">
          <div className="absolute inset-0 bg-white/20 rounded-full blur-2xl animate-pulse" />
          <div className="relative bg-white/10 backdrop-blur-sm p-8 rounded-3xl border border-white/20">
            <Shield className="w-24 h-24 text-white" strokeWidth={1.5} />
          </div>
        </div>

        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold text-white tracking-tight">GeoFace Nexus</h1>
          <p className="text-white/80 text-lg font-medium">Geo-verified workforce attendance</p>
        </div>
      </div>
    </div>
  );
}
