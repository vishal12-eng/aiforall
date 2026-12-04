import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap",
  {
    variants: {
      variant: {
        default:
          "border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text)]",
        primary:
          "border-[var(--border)] bg-[var(--text)] text-[var(--bg)]",
        accent:
          "border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text)]",
        success:
          "border-[#17c964]/35 bg-[#17c964]/12 text-[#17c964]",
        warning:
          "border-amber-500/35 bg-amber-500/15 text-amber-400",
        danger:
          "border-red-500/35 bg-red-500/15 text-red-400",
        muted:
          "border-[var(--border)] bg-transparent text-[var(--muted)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]",
        className
      )}
      {...props}
    />
  );
}
