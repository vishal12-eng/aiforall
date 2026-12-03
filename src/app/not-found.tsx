import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center space-y-4">
      <p className="text-xs font-mono uppercase tracking-wider text-[#24C8B5]">
        404 · Not Found
      </p>
      <h1 className="text-3xl font-bold text-[var(--text)]">
        This AiFORALL page could not be found
      </h1>
      <p className="text-sm text-[var(--muted)]">
        The AI tool, category, or page you requested may have moved or been
        archived.
      </p>
      <div className="flex justify-center gap-3 pt-2">
        <Link href="/">
          <Button>Back Home</Button>
        </Link>
        <Link href="/discover">
          <Button variant="outline">Explore Tools</Button>
        </Link>
      </div>
    </div>
  );
}
