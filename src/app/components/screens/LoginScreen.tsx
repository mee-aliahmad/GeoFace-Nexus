import { Shield } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface LoginScreenProps {
  onLogin: () => void;
}

export function LoginScreen({ onLogin }: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = () => {
    if (email && password) {
      onLogin();
    }
  };

  return (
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

          <div className="space-y-4">
            <Input
              label="Employee ID or Email"
              type="text"
              placeholder="Enter your employee ID"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <Input
              label="Password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            <Button fullWidth onClick={handleLogin}>
              Login
            </Button>

            <button className="w-full text-center text-sm text-primary font-medium">
              Forgot Password?
            </button>
          </div>

          <div className="text-center">
            <p className="text-sm text-muted-foreground">
              Use your company-provided credentials
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
