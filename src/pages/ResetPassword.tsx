import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { KeyRound } from 'lucide-react';
import { supabase } from '../services/supabase';
import { useSession } from '../hooks/useSession';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

/** Opened from the password reset email. The link signs the user in, then they choose a new password here. */
export const ResetPassword: React.FC = () => {
  const navigate = useNavigate();
  const { session, isLoading } = useSession();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }

    setIsSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setIsSaving(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    toast.success('Password changed');
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="min-h-screen bg-primary-bg flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-card-bg border border-border-custom rounded-2xl p-6 space-y-5">
        <div>
          <h1 className="text-lg font-bold text-text-primary">Choose a new password</h1>
          <p className="text-xs text-text-secondary mt-1">Inventory Pro admin</p>
        </div>

        {isLoading ? (
          <p className="text-xs text-text-secondary">Checking your reset link...</p>
        ) : !session ? (
          <div className="space-y-4">
            <p className="text-xs text-text-secondary">
              This reset link is invalid or has expired. Request a new one from the login page.
            </p>
            <Button variant="secondary" className="w-full" onClick={() => navigate('/login')}>
              Back to login
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              type="password"
              label="New password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              leftIcon={<KeyRound className="h-4.5 w-4.5" />}
              autoComplete="new-password"
            />
            <Input
              type="password"
              label="Confirm new password"
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              leftIcon={<KeyRound className="h-4.5 w-4.5" />}
              autoComplete="new-password"
            />
            {error && <p className="text-xs text-danger">{error}</p>}
            <Button type="submit" variant="primary" className="w-full" isLoading={isSaving}>
              Save new password
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};

export default ResetPassword;
