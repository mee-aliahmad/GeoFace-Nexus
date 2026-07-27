import { useNavigate } from 'react-router-dom';
import { MessageCircle, Book, AlertCircle, Phone } from 'lucide-react';

export default function HelpPage() {
  const navigate = useNavigate();

  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="bg-primary p-6 pb-8">
        <button onClick={() => navigate('/dashboard')} className="text-white mb-4">← Back</button>
        <h1 className="text-2xl font-bold text-white mb-1">Help & Support</h1>
        <p className="text-white/80 text-sm">Get assistance</p>
      </div>

      <div className="px-6 space-y-3 -mt-4">
        <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
          <div className="flex items-start gap-3">
            <div className="bg-primary/10 p-3 rounded-xl">
              <MessageCircle className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-foreground mb-1">Contact Admin</h3>
              <p className="text-sm text-muted-foreground mb-3">
                Reach out to your administrator for assistance with app issues or questions
              </p>
              <button className="text-sm font-semibold text-primary">Send Message →</button>
            </div>
          </div>
        </div>

        <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
          <div className="flex items-start gap-3">
            <div className="bg-primary/10 p-3 rounded-xl">
              <Book className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-foreground mb-1">Frequently Asked Questions</h3>
              <p className="text-sm text-muted-foreground mb-3">
                Browse common questions and answers
              </p>
              <div className="space-y-2">
                <details className="text-sm">
                  <summary className="font-semibold text-foreground cursor-pointer">How do I mark attendance?</summary>
                  <p className="text-muted-foreground mt-2 pl-4">
                    To mark attendance, you must be inside your assigned geofence location. Navigate to the Home screen,
                    tap "Mark Check-In", and complete the face verification process.
                  </p>
                </details>
                <details className="text-sm">
                  <summary className="font-semibold text-foreground cursor-pointer">What are session alerts?</summary>
                  <p className="text-muted-foreground mt-2 pl-4">
                    Session alerts are random verification checks during your shift to confirm you are still at your
                    assigned location. You'll receive a notification and must respond within the given time limit.
                  </p>
                </details>
                <details className="text-sm">
                  <summary className="font-semibold text-foreground cursor-pointer">Why is my verification failing?</summary>
                  <p className="text-muted-foreground mt-2 pl-4">
                    Verification may fail due to poor lighting, face partially covered, or being outside the geofence.
                    Make sure you're in a well-lit area with your face clearly visible and within the assigned location.
                  </p>
                </details>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
          <div className="flex items-start gap-3">
            <div className="bg-primary/10 p-3 rounded-xl">
              <AlertCircle className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-foreground mb-1">Report App Issue</h3>
              <p className="text-sm text-muted-foreground mb-3">
                Experiencing technical problems? Let us know
              </p>
              <button className="text-sm font-semibold text-primary">Report Issue →</button>
            </div>
          </div>
        </div>

        <div className="bg-card rounded-2xl border border-accent/20 shadow-sm p-5 bg-accent/5">
          <div className="flex items-start gap-3">
            <div className="bg-accent/10 p-3 rounded-xl">
              <Phone className="w-6 h-6 text-accent" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-foreground mb-1">Emergency Contact</h3>
              <p className="text-sm text-muted-foreground mb-2">
                For urgent security matters
              </p>
              <a href="tel:+15551234567" className="text-lg font-bold text-accent">
                +1 (555) 123-4567
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
