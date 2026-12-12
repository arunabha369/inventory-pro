import React, { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  containerClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className = '',
      type = 'text',
      label,
      error,
      helperText,
      leftIcon,
      rightIcon,
      containerClassName = '',
      id,
      ...props
    },
    ref
  ) => {
    const [showPassword, setShowPassword] = useState(false);
    const generatedId = useId();
    const inputId = id || generatedId;
    
    const isPassword = type === 'password';
    const currentType = isPassword ? (showPassword ? 'text' : 'password') : type;

    return (
      <div className={`flex flex-col gap-1.5 w-full ${containerClassName}`}>
        {label && (
          <label
            htmlFor={inputId}
            className="text-xs font-semibold text-text-secondary uppercase tracking-wider select-none"
          >
            {label}
          </label>
        )}
        
        <div className="relative flex items-center">
          {leftIcon && (
            <div className="absolute left-4 text-text-secondary pointer-events-none flex items-center justify-center">
              {leftIcon}
            </div>
          )}
          
          <input
            id={inputId}
            type={currentType}
            ref={ref}
            className={`w-full h-11 bg-secondary-bg border rounded-xl text-sm px-4 text-text-primary transition-all duration-200 outline-none
              ${leftIcon ? 'pl-11' : ''}
              ${rightIcon || isPassword ? 'pr-11' : ''}
              ${error 
                ? 'border-danger/70 focus:border-danger focus:ring-1 focus:ring-danger' 
                : 'border-border-custom hover:border-primary-accent/40 focus:border-primary-accent focus:ring-2 focus:ring-primary-accent/20'
              }
              disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
            {...props}
          />

          {/* Password toggle icon */}
          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword(prev => !prev)}
              className="absolute right-4 text-text-secondary hover:text-text-primary transition-colors cursor-pointer select-none"
              tabIndex={-1}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          )}

          {/* Custom right icon (if not password) */}
          {!isPassword && rightIcon && (
            <div className="absolute right-4 text-text-secondary flex items-center justify-center">
              {rightIcon}
            </div>
          )}
        </div>

        {error && (
          <span className="text-xs font-medium text-danger animate-fade-in">
            {error}
          </span>
        )}

        {!error && helperText && (
          <span className="text-xs text-text-secondary">
            {helperText}
          </span>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
