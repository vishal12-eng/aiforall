"use client";

import { useEffect, useRef, useState } from "react";
import { Shapes } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LogoStatus } from "@/types/database";

export interface ToolLogoProps {
  name: string;
  logoUrl?: string | null;
  logoStatus?: LogoStatus;
  altText?: string | null;
  size?: "sm" | "md" | "lg";
  priority?: boolean;
  className?: string;
}

const SIZE_CONFIG = {
  sm: {
    container: "h-10 w-10 rounded-[10px] p-1.5",
    image: "h-7 w-7",
    px: 28,
    fallbackIcon: "h-4 w-4",
  },
  md: {
    container: "h-12 w-12 rounded-[14px] p-1.5",
    image: "h-9 w-9",
    px: 36,
    fallbackIcon: "h-5 w-5",
  },
  lg: {
    container: "h-16 w-16 rounded-[14px] p-2",
    image: "h-12 w-12",
    px: 48,
    fallbackIcon: "h-6 w-6",
  },
} as const;

/**
 * Reusable official brand logo renderer.
 * Displays strictly verified original assets with preserved proportions (`object-contain`),
 * zero color filters or distortion, loading state, error recovery, and a neutral fallback
 * whenever an official logo is missing, unverified, or broken.
 */
export function ToolLogo({
  name,
  logoUrl,
  logoStatus,
  altText,
  size = "md",
  priority = false,
  className,
}: ToolLogoProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const imgError = Boolean(logoUrl) && failedUrl === logoUrl;

  const effectiveStatus: LogoStatus = imgError
    ? "broken"
    : logoStatus ?? (logoUrl ? "unverified" : "missing");

  const canDisplayOfficialLogo =
    Boolean(logoUrl) && !imgError && effectiveStatus === "verified";

  useEffect(() => {
    if (!canDisplayOfficialLogo || !logoUrl) return;
    queueMicrotask(() => {
      const el = imgRef.current;
      if (el && el.complete && el.naturalWidth === 0) {
        setFailedUrl(logoUrl);
      }
    });
  }, [canDisplayOfficialLogo, logoUrl]);

  const dims = SIZE_CONFIG[size];
  const resolvedAlt = altText?.trim() || `${name} official logo`;

  return (
    <div
      data-logo-status={effectiveStatus}
      className={cn(
        "relative flex items-center justify-center shrink-0 overflow-hidden border border-[var(--border)] bg-[var(--surface-secondary)]/85 transition-colors select-none",
        dims.container,
        className
      )}
    >
      {canDisplayOfficialLogo ? (
        <img
          ref={imgRef}
          src={logoUrl as string}
          alt={resolvedAlt}
          width={dims.px}
          height={dims.px}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(logoUrl ?? null)}
          className={cn("object-contain object-center", dims.image)}
        />
      ) : (
        <span
          role="img"
          aria-label={`${name} logo pending verification`}
          title={
            effectiveStatus === "broken"
              ? "Official logo unavailable"
              : "Official brand logo pending verification"
          }
          className="flex items-center justify-center text-[var(--muted)]/75"
        >
          <Shapes className={dims.fallbackIcon} aria-hidden="true" />
        </span>
      )}
    </div>
  );
}
