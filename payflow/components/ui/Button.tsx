"use client";

import { ButtonHTMLAttributes, forwardRef } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "success" | "ghost" | "danger" | "outline";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  fullWidth?: boolean;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = "primary",
      size = "md",
      loading = false,
      fullWidth = false,
      disabled,
      className = "",
      ...props
    },
    ref
  ) => {
    const baseStyles =
      "relative inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-bg-primary overflow-hidden";

    const variantStyles = {
      primary: "text-white focus:ring-accent",
      secondary:
        "bg-bg-tertiary text-text-primary border border-border hover:bg-bg-elevated hover:border-border-hover focus:ring-text-muted",
      success:
        "bg-success text-bg-primary font-semibold hover:opacity-90 focus:ring-success",
      ghost:
        "bg-transparent text-text-secondary hover:bg-bg-tertiary hover:text-text-primary focus:ring-text-muted",
      danger:
        "bg-error-muted text-error hover:bg-error hover:text-white focus:ring-error",
      outline:
        "bg-transparent text-text-primary border border-border hover:bg-bg-tertiary hover:border-border-hover focus:ring-text-muted",
    };

    const sizeStyles = {
      sm: "px-4 py-2 text-sm",
      md: "px-6 py-3 text-base",
      lg: "px-8 py-4 text-lg",
    };

    const widthStyles = fullWidth ? "w-full" : "";
    const disabledStyles = disabled || loading ? "opacity-40 cursor-not-allowed" : "";

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${widthStyles} ${disabledStyles} ${className}`}
        {...props}
      >
        {/* Gradient background for primary */}
        {variant === "primary" && (
          <>
            <div className="absolute inset-0 bg-gradient-to-r from-accent to-[#ff8a65] transition-opacity duration-300" />
            <div className="absolute inset-0 bg-accent-hover opacity-0 hover:opacity-100 transition-opacity duration-300" />
          </>
        )}
        
        {/* Success gradient background */}
        {variant === "success" && (
          <div className="absolute inset-0 bg-success transition-opacity duration-300" />
        )}
        
        {/* Content wrapper */}
        <span className="relative flex items-center justify-center gap-2">
          {loading && (
            <svg
              className="animate-spin h-5 w-5"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
          )}
          {children}
        </span>
      </button>
    );
  }
);

Button.displayName = "Button";

export default Button;
