import Link from "next/link";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  showTagline?: boolean;
  compact?: boolean;
}

export function AiForAllLogo({
  className,
  showTagline = false,
  compact = false,
}: LogoProps) {
  return (
    <Link
      href="/"
      className={cn(
        "inline-flex items-center gap-2.5 select-none group focus:outline-none shrink-0",
        className
      )}
      aria-label="AiFORALL Home"
    >
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 transition-transform duration-200 group-hover:scale-105"
      >
        <rect
          x="1"
          y="1"
          width="34"
          height="34"
          rx="10"
          fill="#111827"
          stroke="#273449"
          strokeWidth="1.5"
        />
        <path
          d="M18 7.5L26.5 26.5H22.4L20.6 22.2H15.4L13.6 26.5H9.5L18 7.5ZM18 13.7L16.5 18.6H19.5L18 13.7Z"
          fill="#F8FAFC"
        />
        <circle cx="18" cy="7.5" r="2.2" fill="#20D5F2" />
        <path
          d="M11 26.5L18 11.5L25 26.5"
          stroke="#7957FF"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.75"
        />
      </svg>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-lg font-bold tracking-tight text-[var(--text)]">
            Ai<span className="text-[#7957FF]">FOR</span>
            <span className="text-[#20D5F2]">ALL</span>
          </span>
          {showTagline && (
            <span className="text-[10px] font-medium tracking-wide text-[var(--muted)] mt-0.5">
              Discover AI. Unlock Possibilities.
            </span>
          )}
        </div>
      )}
    </Link>
  );
}
