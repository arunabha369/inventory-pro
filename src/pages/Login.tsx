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
    <div className="min-h-screen w-full bg-primary-bg text-text-primary">
      {/* Google Fonts — move these links into your index.html instead if you'd rather not inject them here */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap');
        .font-display { font-family: 'Space Grotesk', ui-sans-serif, system-ui, sans-serif; }
      `}</style>

      <div className="flex min-h-screen w-full">
        {/* ================= LEFT: HERO PANEL ================= */}
        <div className="relative hidden lg:flex lg:w-[52%] xl:w-[56%] overflow-hidden bg-[#0b0a1f]">
          <div className="absolute inset-0 bg-[radial-gradient(800px_500px_at_20%_20%,rgba(141,112,255,0.55),transparent_60%),radial-gradient(700px_500px_at_90%_80%,rgba(236,72,153,0.35),transparent_60%),radial-gradient(500px_400px_at_70%_10%,rgba(56,189,248,0.30),transparent_60%)]" />
          <div className="absolute inset-0 opacity-[0.12] [background-image:linear-gradient(rgba(255,255,255,.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.6)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
          {/* Tonal wash so the palette matches the console, plus legibility gradient */}
          <div className="absolute inset-0 bg-linear-to-br from-[#140b3a]/60 via-transparent to-[#05040f]/80" />
          <div className="absolute inset-0 bg-linear-to-t from-[#05040f] via-transparent to-transparent" />


          {/* Hero copy and a live-looking preview card */}
          <div className="relative z-10 flex w-full flex-col justify-between p-12 text-white">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-white/70">
              <Route className="h-3.5 w-3.5 text-[#c4b5fd]" />
              Dealer Operating System
            </div>
            <div className="max-w-md">
              <h1 className="text-4xl xl:text-5xl font-extrabold leading-[1.05] tracking-tight">
                Every vehicle, battery and rupee, <span className="bg-linear-to-r from-[#c4b5fd] via-[#f0abfc] to-[#7dd3fc] bg-clip-text text-transparent">in one place.</span>
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-white/70">
                Stock by chassis, spare parts, batteries, bookings, invoices and EMI collections for your electric vehicle dealership.
              </p>
              <div className="mt-8 grid grid-cols-3 gap-3">
                {[
                  { k: 'Chassis-level', v: 'Stock' },
                  { k: 'GST-ready', v: 'Invoices' },
                  { k: 'Monthly', v: 'EMI plans' },
                ].map(item => (
                  <div key={item.v} className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-md">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-white/50">{item.k}</p>
                    <p className="mt-1 text-sm font-bold">{item.v}</p>
                  </div>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-white/40">Internal admin console</p>
          </div>
        </div>

        {/* ================= RIGHT: FORM PANEL ================= */}
        <div className="flex flex-1 flex-col justify-center px-6 sm:px-10 md:px-16 lg:px-14 xl:px-20 py-12 relative">
          {/* faint grid texture, contained to this panel only */}
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:28px_28px]" />

          <div className="relative z-10 w-full max-w-sm mx-auto">
            {/* mobile-only brand mark, since the hero panel is hidden below lg */}
            <div className="mb-10 flex items-center gap-2.5 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg brand-gradient text-white font-display font-bold">
                A
              </div>
              <span className="font-display font-semibold tracking-tight">
                Inventory Pro
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary-accent mb-3">
              <Sparkles className="h-3.5 w-3.5" />
              Admin sign in
            </div>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-text-primary mb-2">
              Welcome back to the yard
            </h2>
            <p className="text-sm text-text-secondary mb-8">
              Sign in with your dealership credentials to manage the console.
            </p>

            {formError && (
              <div className="w-full bg-red-500/10 border border-red-500/25 rounded-xl p-3.5 flex gap-2.5 text-xs text-danger font-medium mb-6">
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
                  className="text-primary-accent hover:underline transition-colors cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              <Button
                type="submit"
                variant="primary"
                className="w-full h-12 text-sm font-semibold mt-2 active:scale-[0.99] transition-transform"
                isLoading={isLoading}
              >
                Sign in
              </Button>
            </form>

            <p className="mt-10 text-center text-[11px] tracking-widest font-semibold text-text-secondary/60 uppercase">
              Inventory Pro &copy; {new Date().getFullYear()}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;