import { Camera, RefreshCw } from 'lucide-react';
import { useState, useEffect } from 'react';
import { Button } from '../ui/Button';

interface FaceVerificationScreenProps {
  onSuccess: () => void;
  onBack: () => void;
}

export function FaceVerificationScreen({ onSuccess, onBack }: FaceVerificationScreenProps) {
  const [step, setStep] = useState<'ready' | 'scanning' | 'processing'>('ready');
  const [instruction, setInstruction] = useState('Position your face inside the frame');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (step === 'scanning') {
      const instructions = [
        'Look straight at the camera',
        'Blink twice',
        'Turn your head slightly left',
        'Turn your head slightly right',
        'Verifying identity...',
      ];

      let currentIndex = 0;
      const interval = setInterval(() => {
        if (currentIndex < instructions.length) {
          setInstruction(instructions[currentIndex]);
          setProgress(((currentIndex + 1) / instructions.length) * 100);
          currentIndex++;
        } else {
          clearInterval(interval);
          setStep('processing');
          setTimeout(() => {
            onSuccess();
          }, 1000);
        }
      }, 1500);

      return () => clearInterval(interval);
    }
  }, [step, onSuccess]);

  return (
    <div className="h-screen w-full bg-background flex flex-col">
      <div className="bg-primary p-6 pb-8">
        <button onClick={onBack} className="text-white mb-4">← Back</button>
        <h1 className="text-2xl font-bold text-white">Face Verification</h1>
        <p className="text-white/80 text-sm mt-1">Follow the instructions</p>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 pb-24">
        <div className="w-full max-w-sm space-y-6">
          <div className="relative aspect-square bg-gradient-to-br from-primary/10 to-primary/5 rounded-3xl border-4 border-primary/20 flex items-center justify-center overflow-hidden">
            {step === 'ready' && (
              <div className="text-center">
                <Camera className="w-20 h-20 text-primary mx-auto mb-4" />
                <p className="text-muted-foreground">Camera Preview</p>
              </div>
            )}

            {(step === 'scanning' || step === 'processing') && (
              <>
                <div className="absolute inset-0 bg-muted/20" />
                <div className="absolute inset-8 border-4 border-white rounded-full animate-pulse" />
                <div className="absolute inset-12 border-4 border-primary rounded-full" />
              </>
            )}

            {step === 'scanning' && (
              <div className="absolute top-4 left-4 right-4 bg-black/60 backdrop-blur-sm rounded-xl p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-white text-sm font-semibold">{instruction}</span>
                  <span className="text-white text-xs">{Math.round(progress)}%</span>
                </div>
                <div className="h-1.5 bg-white/20 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-secondary transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="bg-muted/50 rounded-xl p-4">
              <h4 className="font-semibold text-foreground text-sm mb-2">Verification Steps</h4>
              <ul className="space-y-1 text-sm text-muted-foreground">
                <li className={step !== 'ready' ? 'line-through text-secondary' : ''}>• Position face in frame</li>
                <li className={step === 'processing' ? 'line-through text-secondary' : ''}>• Follow liveness instructions</li>
                <li>• Identity confirmation</li>
              </ul>
            </div>

            {step === 'ready' && (
              <Button fullWidth onClick={() => setStep('scanning')}>
                Start Verification
              </Button>
            )}

            {step === 'processing' && (
              <div className="text-center">
                <div className="inline-flex items-center gap-2 text-primary">
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  <span className="font-semibold">Processing verification...</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
