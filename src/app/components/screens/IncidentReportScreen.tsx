import { AlertCircle, Camera, MapPin } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface IncidentReportScreenProps {
  onBack: () => void;
  onSubmit: () => void;
}

export function IncidentReportScreen({ onBack, onSubmit }: IncidentReportScreenProps) {
  const [title, setTitle] = useState('');
  const [severity, setSeverity] = useState('');
  const [description, setDescription] = useState('');

  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="bg-primary p-6 pb-8">
        <button onClick={onBack} className="text-white mb-4">← Back</button>
        <h1 className="text-2xl font-bold text-white mb-1">Report Incident</h1>
        <p className="text-white/80 text-sm">Document site incidents</p>
      </div>

      <div className="px-6 space-y-4 -mt-4">
        <Card>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">Site</label>
              <div className="bg-muted/50 rounded-xl px-4 py-3">
                <p className="font-semibold text-foreground">Central Plaza Shopping Mall</p>
                <p className="text-sm text-muted-foreground">Current shift location</p>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">Incident Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Brief description of the incident"
                className="w-full px-4 py-3 rounded-xl border border-input bg-input-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">Severity Level</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setSeverity('low')}
                  className={`px-4 py-3 rounded-xl font-semibold text-sm border-2 transition-all ${
                    severity === 'low'
                      ? 'border-info bg-info/10 text-info'
                      : 'border-border bg-card text-muted-foreground'
                  }`}
                >
                  Low
                </button>
                <button
                  onClick={() => setSeverity('medium')}
                  className={`px-4 py-3 rounded-xl font-semibold text-sm border-2 transition-all ${
                    severity === 'medium'
                      ? 'border-warning bg-warning/10 text-warning'
                      : 'border-border bg-card text-muted-foreground'
                  }`}
                >
                  Medium
                </button>
                <button
                  onClick={() => setSeverity('high')}
                  className={`px-4 py-3 rounded-xl font-semibold text-sm border-2 transition-all ${
                    severity === 'high'
                      ? 'border-accent bg-accent/10 text-accent'
                      : 'border-border bg-card text-muted-foreground'
                  }`}
                >
                  High
                </button>
                <button
                  onClick={() => setSeverity('critical')}
                  className={`px-4 py-3 rounded-xl font-semibold text-sm border-2 transition-all ${
                    severity === 'critical'
                      ? 'border-danger bg-danger/10 text-danger'
                      : 'border-border bg-card text-muted-foreground'
                  }`}
                >
                  Critical
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={5}
                placeholder="Provide detailed information about the incident..."
                className="w-full px-4 py-3 rounded-xl border border-input bg-input-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">Add Photo (Optional)</label>
              <button className="w-full px-4 py-4 rounded-xl border-2 border-dashed border-border bg-muted/30 hover:bg-muted/50 transition-colors flex items-center justify-center gap-2 text-muted-foreground">
                <Camera className="w-5 h-5" />
                <span>Take Photo or Choose from Gallery</span>
              </button>
            </div>
          </div>
        </Card>

        <Card className="bg-muted/50">
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-primary mt-0.5" />
            <div className="flex-1">
              <h4 className="font-semibold text-foreground text-sm mb-1">Location Tagged</h4>
              <p className="text-sm text-muted-foreground">Current GPS coordinates will be attached to this report</p>
            </div>
          </div>
        </Card>

        <Button fullWidth onClick={onSubmit}>
          Submit Incident Report
        </Button>
      </div>
    </div>
  );
}
