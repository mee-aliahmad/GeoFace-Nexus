import { Loader2 } from 'lucide-react';
import { APP_NAME } from '@/constants';

interface LoadingScreenProps { message?: string; }

export function LoadingScreen({ message = 'Loading...' }: LoadingScreenProps) {
  return (
    <div className="h-screen w-full flex flex-col items-center justify-center bg-gradient-to-br from-primary to-primary/80">
      <div className="text-center space-y-6">
        <div className="inline-flex items-center justify-center w-20 h-20 bg-white/10 backdrop-blur-sm rounded-2xl">
          <span className="text-3xl font-bold text-white">GN</span>
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">{APP_NAME}</h1>
          <p className="text-white/70 text-sm mt-1">{message}</p>
        </div>
        <Loader2 className="w-6 h-6 text-white animate-spin mx-auto" />
      </div>
    </div>
  );
}
