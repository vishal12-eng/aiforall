"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

const PALETTES = [
  "bg-[#7957FF]/15 text-[#A78BFA] border-[#7957FF]/35",
  "bg-[#20D5F2]/15 text-[#20D5F2] border-[#20D5F2]/35",
  "bg-indigo-500/15 text-indigo-400 border-indigo-500/35",
  "bg-emerald-500/15 text-emerald-400 border-emerald-500/35",
  "bg-amber-500/15 text-amber-400 border-amber-500/35",
];

export function ToolAvatar({
  name,
  logoUrl,
  size = "md",
  className,
}: {
  name: string;
  logoUrl?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);

  const initials = name
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  const hash = name
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const palette = PALETTES[hash % PALETTES.length];

  const sizeClass =
    size === "sm"
      ? "h-9 w-9 text-xs rounded-lg"
      : size === "lg"
        ? "h-16 w-16 text-xl rounded-2xl"
        : "h-11 w-11 text-sm rounded-xl";

  if (logoUrl && !imgError) {
    return (
      <img
        src={logoUrl}
        alt={`${name} logo`}
        onError={() => setImgError(true)}
        className={cn(
          "object-cover border border-[var(--border)] bg-[var(--surface-secondary)] shrink-0",
          sizeClass,
          className
        )}
      />
    );
  }

  return (
    <div
      className={cn(
        "flex items-center justify-center font-bold border shrink-0 select-none tracking-tight shadow-inner",
        palette,
        sizeClass,
        className
      )}
      aria-hidden="true"
    >
      {initials || "AI"}
    </div>
  );
}
