import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text)]/30 disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--button-bg)] text-[var(--button-text)] border border-transparent hover:-translate-y-px hover:opacity-90 hover:shadow-[0_4px_20px_rgba(0,0,0,0.12)]",
        secondary:
          "bg-[var(--surface-secondary)] text-[var(--text)] hover:bg-[var(--border)] border border-[var(--border)]",
        outline:
          "bg-transparent text-[var(--text)] border border-[var(--border)] hover:bg-[var(--surface-secondary)] hover:border-[var(--text)]/40",
        ghost:
          "bg-transparent text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-secondary)]",
        accent:
          "bg-[#17c964] text-[#0a0a0a] font-semibold hover:bg-[#14b359]",
        danger:
          "bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/30 hover:bg-red-500/20",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-10 px-4 text-sm",
        lg: "h-11 px-6 text-sm",
        icon: "h-9 w-9 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";
