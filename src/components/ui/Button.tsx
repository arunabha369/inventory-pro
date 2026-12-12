import React from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className = '',
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    // Style configurations based on theme
    const baseStyles = 'inline-flex items-center justify-center rounded-xl font-semibold transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 cursor-pointer';
    
    const variants = {
      primary: 'brand-gradient text-white shadow-lg shadow-primary-accent/25 hover:brightness-110 hover:shadow-primary-accent/40 focus-visible:ring-primary-accent',
      secondary: 'bg-card-bg text-text-primary border border-border-custom shadow-sm hover:bg-secondary-bg hover:border-primary-accent/40 focus-visible:ring-primary-accent',
      danger: 'bg-danger text-white hover:brightness-110 shadow-md shadow-danger/20 focus-visible:ring-danger',
      outline: 'bg-transparent text-text-primary border border-border-custom hover:bg-secondary-bg hover:border-primary-accent/40 focus-visible:ring-primary-accent',
      ghost: 'bg-transparent text-text-secondary hover:bg-secondary-bg hover:text-text-primary focus-visible:ring-primary-accent',
    };

    const sizes = {
      sm: 'h-9 px-3 text-xs gap-1.5',
      md: 'h-10 px-4 text-sm gap-2',
      lg: 'h-13 px-7 text-base gap-2.5',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
        {...props}
      >
        {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
        {!isLoading && leftIcon && <span className="flex items-center justify-center">{leftIcon}</span>}
        <span>{children}</span>
        {!isLoading && rightIcon && <span className="flex items-center justify-center">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';
