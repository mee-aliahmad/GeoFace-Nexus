import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { employeeLoginSchema, type EmployeeLoginFormData } from '@/lib/validations/loginSchema';
import { useAuthStore } from '@/store/authStore';
import { Shield, Eye, EyeOff } from 'lucide-react';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, isAuthenticated, role } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<EmployeeLoginFormData>({ resolver: zodResolver(employeeLoginSchema) });

  const permissionsGranted = localStorage.getItem('gfn_permissions_granted') === 'true';
  const postLoginRoute = permissionsGranted ? '/dashboard' : '/permissions';

  // Only skip the form when an EMPLOYEE is already signed in — a signed-in
  // admin must still be able to reach this page to switch accounts.
  // <Navigate> rather than a mid-render navigate(), which React does not
  // guarantee will run, so reloading while signed in used to do nothing.
  if (isAuthenticated && role === 'employee') return <Navigate to={postLoginRoute} replace />;

  const onSubmit = async (data: EmployeeLoginFormData) => {
    setServerError('');
    const result = await login({ id: data.employeeId, password: data.password });
    if (result.success) navigate(postLoginRoute, { replace: true });
    else setServerError(result.error || 'Invalid credentials');
  };

  return (
    <div className="min-h-screen bg-background flex justify-center">
      <div className="w-full max-w-[430px] relative">
        <div className="h-screen w-full bg-background flex flex-col">
          <div className="flex-1 flex flex-col items-center justify-center px-6 pb-20">
            <div className="w-full max-w-sm space-y-8">
              <div className="text-center space-y-4">
                <div className="flex justify-center">
                  <div className="bg-primary/10 p-4 rounded-2xl">
                    <Shield className="w-16 h-16 text-primary" strokeWidth={1.5} />
                  </div>
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-foreground">GeoFace Nexus</h1>
                  <p className="text-muted-foreground mt-2">Sign in to continue</p>
                </div>
              </div>

              {serverError && (
                <div className="bg-danger/10 border border-danger/20 text-danger text-sm rounded-xl p-3 text-center">{serverError}</div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Employee ID or Email</label>
                  <input
                    {...register('employeeId')}
                    type="text"
                    placeholder="Enter your employee ID"
                    className="w-full px-4 py-3 border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-input-background"
                  />
                  {errors.employeeId && <p className="text-danger text-xs mt-1">{errors.employeeId.message}</p>}
                </div>

                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Password</label>
                  <div className="relative">
                    <input
                      {...register('password')}
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your password"
                      className="w-full px-4 py-3 border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-input-background pr-12"
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                  {errors.password && <p className="text-danger text-xs mt-1">{errors.password.message}</p>}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? 'Logging in...' : 'Login'}
                </button>

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-border" />
                  <span className="text-xs text-muted-foreground">or</span>
                  <div className="flex-1 h-px bg-border" />
                </div>

                <button
                  type="button"
                  className="w-full py-3 border border-border rounded-xl font-semibold text-foreground hover:bg-muted/50 transition-colors flex items-center justify-center gap-3"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                  </svg>
                  Login with Google
                </button>

                <button type="button" className="w-full text-center text-sm text-primary font-medium">
                  Forgot Password?
                </button>
              </form>

              <div className="text-center">
                <p className="text-sm text-muted-foreground">
                  Use your company-provided credentials
                </p>
                <p className="text-xs text-muted-foreground mt-2">Demo: EMP001 / employee123</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
