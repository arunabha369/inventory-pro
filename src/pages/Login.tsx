import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { KeyRound, Mail, AlertCircle, Route, Sparkles } from 'lucide-react';
import { loginSchema } from '../validation';
import type { LoginInput } from '../validation';
import { authService } from '../services/authService';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

// Hero image: swap this path for wherever you host the asset in your project
export const Login: React.FC = () => {
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: true,
    },
  });

  const handleForgotPassword = async () => {
    const email = getValues('email').trim();
    if (!email) {
      setFormError('Enter your email address above, then click Forgot password.');
      return;
    }
    try {
      await authService.sendPasswordReset(email);
      setFormError(null);
      toast.success(`If ${email} has an account, a reset link is on its way.`);
    } catch (err: any) {
      setFormError(err?.message || 'Could not send the reset email.');
    }
  };

  const onSubmit = async (data: LoginInput) => {
    setIsLoading(true);
    setFormError(null);

    try {
      const { error, session } = await authService.login(data);

      if (error) {
        setFormError(error);
        toast.error(error);
      } else if (session) {
        toast.success('Welcome back');
        navigate('/dashboard');
      }
    } catch {
      setFormError('An unexpected authentication error occurred.');
      toast.error('Authentication error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-primary-bg text-text-primary font-[Inter,ui-sans-serif]">
      {/* Google Fonts — move these links into your index.html instead if you'd rather not inject them here */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap');
        .{ font-family: 'Space Grotesk', ui-sans-serif, system-ui, sans-serif; }
      `}</style>

      <div className="flex min-h-screen w-full">
        {/* ================= LEFT: HERO PANEL ================= */}
        <div className="relative hidden lg:flex lg:w-[52%] xl:w-[56%] overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,#1E3A8A_0%,#0A1330_55%,#050810_100%)]" />
          <div className="absolute inset-0 opacity-[0.12] [background-image:linear-gradient(rgba(255,255,255,.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.6)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
          {/* Tonal wash so the palette matches the console, plus legibility gradient */}
          <div className="absolute inset-0 bg-linear-to-br from-[#0A1330]/70 via-[#0A1330]/30 to-[#050810]/80" />
          <div className="absolute inset-0 bg-linear-to-t from-[#070B14] via-transparent to-transparent" />

          {/* single minimal tag, bottom-left — this is an internal admin console, not a marketing page */}
          <div className="relative z-10 mt-auto p-10 pt-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-[#8A93A6]">
              <Route className="h-3.5 w-3.5 text-[#F5A524]" />
              Admin Console
            </div>
          </div>
        </div>

        {/* ================= RIGHT: FORM PANEL ================= */}
        <div className="flex flex-1 flex-col justify-center px-6 sm:px-10 md:px-16 lg:px-14 xl:px-20 py-12 relative">
          {/* faint grid texture, contained to this panel only */}
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:28px_28px]" />

          <div className="relative z-10 w-full max-w-sm mx-auto">
            {/* mobile-only brand mark, since the hero panel is hidden below lg */}
            <div className="mb-10 flex items-center gap-2.5 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F5A524] text-[#070B14] font-bold">
                A
              </div>
              <span className="font-semibold tracking-tight">
                Inventory Pro
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F5A524] mb-3">
              <Sparkles className="h-3.5 w-3.5" />
              Admin sign in
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-text-primary mb-2">
              Welcome back to the yard
            </h2>
            <p className="text-sm text-text-secondary mb-8">
              Sign in with your dealership credentials to manage the console.
            </p>

            {formError && (
              <div className="w-full bg-red-500/10 border border-red-500/25 rounded-xl p-3.5 flex gap-2.5 text-xs text-red-300 font-medium mb-6">
                <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                <div className="leading-relaxed">{formError}</div>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} autoComplete="off" className="w-full space-y-5">
              <Input
                {...register('email')}
                type="email"
                label="Email address"
                placeholder="you@example.com"
                error={errors.email?.message}
                disabled={isLoading}
                leftIcon={<Mail className="h-4.5 w-4.5" />}
              />

              <Input
                {...register('password')}
                type="password"
                label="Password"
                placeholder="••••••••"
                error={errors.password?.message}
                disabled={isLoading}
                leftIcon={<KeyRound className="h-4.5 w-4.5" />}
              />

              <div className="flex items-center justify-between text-xs font-medium py-1">
                <label className="flex items-center gap-2 cursor-pointer text-text-secondary hover:text-text-primary transition-colors select-none">
                  <input
                    {...register('rememberMe')}
                    type="checkbox"
                    disabled={isLoading}
                    className="h-4 w-4 rounded-md border-border-custom bg-secondary-bg accent-primary-accent cursor-pointer focus:ring-0 focus:ring-offset-0"
                  />
                  <span>Remember this device</span>
                </label>

                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={isLoading}
                  className="text-[#F5A524] hover:text-[#FBBF24] transition-colors cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              <Button
                type="submit"
                variant="primary"
                className="w-full h-12 text-sm font-semibold mt-2 bg-[#F5A524] hover:bg-[#FBBF24] text-[#070B14] border-none shadow-lg shadow-[#F5A524]/20 active:scale-[0.99] transition-transform"
                isLoading={isLoading}
              >
                Sign in
              </Button>
            </form>

            <p className="mt-10 text-center text-[11px] tracking-widest font-semibold text-[#3D465C] uppercase">
              Inventory Pro &copy; {new Date().getFullYear()}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;