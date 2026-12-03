import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7957FF] disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none",
  {
    variants: {
      variant: {
        default:
          "bg-[#7957FF] text-white hover:bg-[#6741F7] border border-transparent shadow-sm",
        secondary:
          "bg-[var(--surface-secondary)] text-[var(--text)] hover:bg-[var(--border)] border border-[var(--border)]",
        outline:
          "bg-transparent text-[var(--text)] border border-[var(--border)] hover:bg-[var(--surface-secondary)] hover:border-[#7957FF]/50",
        ghost:
          "bg-transparent text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-secondary)]",
        accent:
          "bg-[#20D5F2] text-[#080B12] font-semibold hover:bg-[#19BFD9]",
        danger:
          "bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25",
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
