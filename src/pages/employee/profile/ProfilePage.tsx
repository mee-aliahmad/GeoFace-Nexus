import { useNavigate } from 'react-router-dom';
import { User, Phone, Mail, CheckCircle, Calendar, FileText, AlertCircle, HelpCircle, LogOut } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useEmployeeStore } from '@/store/employeeStore';

export default function ProfilePage() {
  const employees = useEmployeeStore((s) => s.employees);
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  // The roster can be empty on a fresh database, so `employees[0]` is not a
  // safe fallback. Build a record from the signed-in user instead; every
  // field below then renders blank rather than throwing.
  const emp = employees.find((e) => e.id === user?.id) ?? {
    id: user?.id ?? '',
    employeeCode: '',
    name: user?.name ?? '',
    email: user?.email ?? '',
    phone: '',
    designation: user?.designation ?? '',
    department: user?.department ?? '',
    status: 'active' as const,
    joinDate: '',
    assignedSiteId: '',
    faceEnrolled: false,
  };

  const handleLogout = () => { logout(); navigate('/login', { replace: true }); };

  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="bg-primary p-6 pb-8">
        <h1 className="text-2xl font-bold text-white mb-1">Profile</h1>
        <p className="text-white/80 text-sm">Your account information</p>
      </div>

      <div className="px-6 space-y-4 -mt-4">
        {/* Profile Card */}
        <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
          <div className="flex items-center gap-4 mb-4">
            <div className="bg-primary/10 p-4 rounded-full">
              <User className="w-12 h-12 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-foreground text-lg">{emp.name}</h3>
              <p className="text-sm text-muted-foreground">{emp.designation}</p>
            </div>
            <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-secondary/10 text-secondary capitalize">{emp.status}</span>
          </div>

          <div className="space-y-3 pt-3 border-t border-border">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Employee ID</span>
              <span className="font-semibold text-foreground">{emp.employeeCode}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Department</span>
              <span className="font-semibold text-foreground">{emp.department}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Company</span>
              <span className="font-semibold text-foreground">SecureGuard Inc.</span>
            </div>
          </div>
        </div>

        {/* Contact Information */}
        <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
          <h4 className="font-semibold text-foreground mb-3">Contact Information</h4>
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="bg-muted/50 p-2 rounded-lg">
                <Phone className="w-4 h-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Phone</p>
                <p className="font-semibold text-foreground">{emp.phone}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="bg-muted/50 p-2 rounded-lg">
                <Mail className="w-4 h-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Email</p>
                <p className="font-semibold text-foreground">{emp.email}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Verification Status */}
        <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
          <h4 className="font-semibold text-foreground mb-3">Verification Status</h4>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Face Enrollment</span>
              <div className="flex items-center gap-1 text-secondary">
                <CheckCircle className="w-4 h-4" />
                <span className="text-sm font-semibold">{emp.faceEnrolled ? 'Enrolled' : 'Not Enrolled'}</span>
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
        </div>

        {/* Navigation Links */}
        <div className="space-y-2">
          {[
            { icon: Calendar, label: 'My Attendance', path: '/attendance-history' },
            { icon: FileText, label: 'Leave Requests', path: '/leave' },
            { icon: AlertCircle, label: 'Incident Reports', path: '/incidents' },
            { icon: HelpCircle, label: 'Help & Support', path: '/help' },
          ].map(({ icon: Icon, label, path }) => (
            <div key={path} onClick={() => navigate(path)} className="bg-card rounded-2xl border border-border shadow-sm p-5 cursor-pointer hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="bg-primary/10 p-2 rounded-lg">
                    <Icon className="w-5 h-5 text-primary" />
                  </div>
                  <span className="font-semibold text-foreground">{label}</span>
                </div>
                <span className="text-muted-foreground">›</span>
              </div>
            </div>
          ))}
        </div>

        {/* Logout */}
        <div onClick={handleLogout} className="bg-danger/5 rounded-2xl border-2 border-danger/20 shadow-sm p-5 cursor-pointer hover:bg-danger/10 transition-colors">
          <div className="flex items-center justify-center gap-2 py-2">
            <LogOut className="w-5 h-5 text-danger" />
            <span className="font-semibold text-danger">Logout</span>
          </div>
        </div>
      </div>
    </div>
  );
}
