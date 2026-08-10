import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { adminLoginSchema, type AdminLoginFormData } from '@/lib/validations/loginSchema';
import { useAuthStore } from '@/store/authStore';
import { Eye, EyeOff, Shield } from 'lucide-react';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const { login, isAuthenticated, role } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<AdminLoginFormData>({ resolver: zodResolver(adminLoginSchema) });
  // Only skip the form when an ADMIN is already signed in. A signed-in
  // employee must still see it: this is a different account, not a wrong-role
  // access attempt, and redirecting them made the admin login unreachable
  // without clearing storage. <Navigate> rather than a mid-render navigate(),
  // which React does not guarantee will run.
  if (isAuthenticated && role === 'admin') return <Navigate to="/admin/dashboard" replace />;

  const onSubmit = async (data: AdminLoginFormData) => {
    setServerError('');
    const result = await login({ email: data.email, password: data.password });
    if (result.success) navigate('/admin/dashboard', { replace: true });
    else setServerError(result.error || 'Invalid credentials');
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center"><div className="inline-flex items-center justify-center w-16 h-16 bg-[#1E3A8A] rounded-2xl mb-4"><Shield className="w-8 h-8 text-white" /></div><h1 className="text-2xl font-bold text-gray-900">GeoFace Nexus</h1><p className="text-gray-500 text-sm mt-1">Admin Dashboard</p></div>
        <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-8">
          <h2 className="text-lg font-bold text-gray-900 mb-1">Admin Login</h2><p className="text-sm text-gray-500 mb-6">Sign in to manage your workforce</p>
          {serverError && <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl p-3 mb-4">{serverError}</div>}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div><label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label><input {...register('email')} type="email" placeholder="admin@geofacenexus.com" className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />{errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}</div>
            <div><label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label><div className="relative"><input {...register('password')} type={showPassword ? 'text' : 'password'} placeholder="Enter password" className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 pr-12" /><button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">{showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}</button></div>{errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}</div>
            <button type="submit" disabled={isSubmitting} className="w-full py-3 bg-[#1E3A8A] text-white rounded-xl font-semibold hover:bg-[#1E3A8A]/90 transition-colors disabled:opacity-50">{isSubmitting ? 'Signing In...' : 'Sign In'}</button>
          </form>
          <p className="text-center text-xs text-gray-400 mt-4">Demo: admin@geofacenexus.com / admin123</p>
        </div>
        <button onClick={() => navigate('/login')} className="w-full text-center text-gray-400 text-sm hover:text-gray-600 transition-colors">← Employee Login</button>
      </div>
    </div>
  );
}
