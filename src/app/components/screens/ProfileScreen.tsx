import { User, Phone, Mail, Building, CheckCircle, Calendar, FileText, AlertCircle, HelpCircle, LogOut } from 'lucide-react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';

interface ProfileScreenProps {
  onNavigate: (screen: string) => void;
  onLogout: () => void;
}

export function ProfileScreen({ onNavigate, onLogout }: ProfileScreenProps) {
  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="bg-primary p-6 pb-8">
        <h1 className="text-2xl font-bold text-white mb-1">Profile</h1>
        <p className="text-white/80 text-sm">Your account information</p>
      </div>

      <div className="px-6 space-y-4 -mt-4">
        <Card>
          <div className="flex items-center gap-4 mb-4">
            <div className="bg-primary/10 p-4 rounded-full">
              <User className="w-12 h-12 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-foreground text-lg">Ali Rahman</h3>
              <p className="text-sm text-muted-foreground">Security Guard</p>
            </div>
            <Badge variant="success">Active</Badge>
          </div>

          <div className="space-y-3 pt-3 border-t border-border">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Employee ID</span>
              <span className="font-semibold text-foreground">EMP-2024-1234</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Department</span>
              <span className="font-semibold text-foreground">Security Services</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Company</span>
              <span className="font-semibold text-foreground">SecureGuard Inc.</span>
            </div>
          </div>
        </Card>

        <Card>
          <h4 className="font-semibold text-foreground mb-3">Contact Information</h4>
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="bg-muted/50 p-2 rounded-lg">
                <Phone className="w-4 h-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Phone</p>
                <p className="font-semibold text-foreground">+1 (555) 123-4567</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="bg-muted/50 p-2 rounded-lg">
                <Mail className="w-4 h-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Email</p>
                <p className="font-semibold text-foreground">ali.rahman@company.com</p>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <h4 className="font-semibold text-foreground mb-3">Verification Status</h4>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Face Enrollment</span>
              <div className="flex items-center gap-1 text-secondary">
                <CheckCircle className="w-4 h-4" />
                <span className="text-sm font-semibold">Enrolled</span>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Account Status</span>
              <div className="flex items-center gap-1 text-secondary">
                <CheckCircle className="w-4 h-4" />
                <span className="text-sm font-semibold">Verified</span>
              </div>
            </div>
          </div>
        </Card>

        <div className="space-y-2">
          <Card onClick={() => onNavigate('attendance-history')}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-primary/10 p-2 rounded-lg">
                  <Calendar className="w-5 h-5 text-primary" />
                </div>
                <span className="font-semibold text-foreground">My Attendance</span>
              </div>
              <span className="text-muted-foreground">›</span>
            </div>
          </Card>

          <Card onClick={() => onNavigate('leave-requests')}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-primary/10 p-2 rounded-lg">
                  <FileText className="w-5 h-5 text-primary" />
                </div>
                <span className="font-semibold text-foreground">Leave Requests</span>
              </div>
              <span className="text-muted-foreground">›</span>
            </div>
          </Card>

          <Card onClick={() => onNavigate('incident-reports')}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-primary/10 p-2 rounded-lg">
                  <AlertCircle className="w-5 h-5 text-primary" />
                </div>
                <span className="font-semibold text-foreground">Incident Reports</span>
              </div>
              <span className="text-muted-foreground">›</span>
            </div>
          </Card>

          <Card onClick={() => onNavigate('help')}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-primary/10 p-2 rounded-lg">
                  <HelpCircle className="w-5 h-5 text-primary" />
                </div>
                <span className="font-semibold text-foreground">Help & Support</span>
              </div>
              <span className="text-muted-foreground">›</span>
            </div>
          </Card>
        </div>

        <Card onClick={onLogout} className="border-2 border-danger/20 bg-danger/5">
          <div className="flex items-center justify-center gap-2 py-2">
            <LogOut className="w-5 h-5 text-danger" />
            <span className="font-semibold text-danger">Logout</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
