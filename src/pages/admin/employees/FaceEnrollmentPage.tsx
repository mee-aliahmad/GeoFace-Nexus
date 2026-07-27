import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, Check } from 'lucide-react';

export default function FaceEnrollmentPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'front' | 'left' | 'right' | 'done'>('front');
  const steps = ['front', 'left', 'right'] as const;
  const labels: Record<string, string> = { front: 'Capture Front Face', left: 'Capture Slightly Left', right: 'Capture Slightly Right' };
  const progress = step === 'done' ? 100 : (steps.indexOf(step as any) / 3) * 100;

  const advance = () => { const idx = steps.indexOf(step as any); if (idx < 2) setStep(steps[idx + 1]); else setStep('done'); };

  return (
    <div className="max-w-3xl">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <div className="flex items-center justify-between mb-6">
          <div><h2 className="text-lg font-semibold text-gray-900">Face Enrollment</h2><p className="text-sm text-gray-500 mt-1">Register employee face data for verification</p></div>
          <span className={`px-3 py-1 text-xs font-semibold rounded-full ${step === 'done' ? 'bg-green-50 text-green-600' : 'bg-amber-50 text-amber-600'}`}>{step === 'done' ? 'Enrolled' : 'In Progress'}</span>
        </div>
        <div className="mb-6"><div className="h-2 bg-gray-100 rounded-full overflow-hidden"><div className="h-full bg-[#1E3A8A] transition-all duration-500" style={{ width: `${progress}%` }} /></div><p className="text-xs text-gray-500 mt-1">{Math.round(progress)}% complete</p></div>
        {step !== 'done' ? (
          <div className="text-center space-y-4">
            <div className="aspect-video bg-gray-100 rounded-xl flex items-center justify-center max-w-md mx-auto"><div className="text-center"><Camera className="w-16 h-16 text-gray-300 mx-auto mb-2" /><p className="text-sm text-gray-400">Camera Preview</p></div></div>
            <div className="bg-blue-50 rounded-xl p-4 max-w-md mx-auto"><p className="text-sm font-semibold text-[#1E3A8A]">{labels[step]}</p><p className="text-xs text-gray-500 mt-1">Ensure good lighting and clear face visibility</p></div>
            <button onClick={advance} className="px-6 py-2.5 bg-[#1E3A8A] text-white rounded-lg text-sm font-medium hover:bg-[#1E3A8A]/90">Capture</button>
          </div>
        ) : (
          <div className="text-center py-8"><div className="inline-flex p-4 bg-green-50 rounded-full mb-4"><Check className="w-12 h-12 text-green-600" /></div><h3 className="text-lg font-semibold text-gray-900">Face Data Enrolled Successfully</h3><p className="text-sm text-gray-500 mt-1">All 3 angles captured with high quality</p></div>
        )}
        <div className="flex justify-end gap-3 mt-6 pt-5 border-t border-gray-100">
          <button onClick={() => navigate('/admin/employees')} className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">{step === 'done' ? 'Done' : 'Cancel'}</button>
        </div>
      </div>
    </div>
  );
}
