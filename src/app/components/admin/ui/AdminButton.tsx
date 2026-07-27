import React from "react";

interface AdminButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost" | "outline";
  size?: "sm" | "md" | "lg";
  icon?: React.ReactNode;
}

const variants = {
  primary: "bg-[#1E3A8A] text-white hover:bg-[#1e3a8a]/90 border-transparent",
  secondary: "bg-[#10B981] text-white hover:bg-[#10B981]/90 border-transparent",
  danger: "bg-red-600 text-white hover:bg-red-700 border-transparent",
  ghost: "bg-transparent text-gray-600 hover:bg-gray-100 border-transparent",
  outline: "bg-white text-gray-700 hover:bg-gray-50 border-gray-200",
};

const sizes = {
  sm: "px-3 py-1.5 text-xs gap-1.5",
  md: "px-4 py-2 text-sm gap-2",
  lg: "px-5 py-2.5 text-base gap-2",
};

export function AdminButton({ variant = "primary", size = "md", icon, children, className = "", ...props }: AdminButtonProps) {
  return (
    <button
      {...props}
      className={`inline-flex items-center font-medium rounded-lg border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {icon && <span className="flex-shrink-0">{icon}</span>}
      {children}
    </button>
  );
}
