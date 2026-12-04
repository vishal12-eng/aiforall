"use client";

import { ToolLogo } from "@/components/tools/tool-logo";
import type { LogoStatus } from "@/types/database";

/**
 * Backwards-compatible wrapper around ToolLogo.
 * Never substitutes colored text initials for an official brand logo.
 */
export function ToolAvatar({
  name,
  logoUrl,
  logoStatus,
  altText,
  size = "md",
  priority = false,
  className,
}: {
  name: string;
  logoUrl?: string | null;
  logoStatus?: LogoStatus;
  altText?: string | null;
  size?: "sm" | "md" | "lg";
  priority?: boolean;
  className?: string;
}) {
  return (
    <ToolLogo
      name={name}
      logoUrl={logoUrl}
      logoStatus={logoStatus}
      altText={altText}
      size={size}
      priority={priority}
      className={className}
    />
  );
}
