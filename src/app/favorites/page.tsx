import type { Metadata } from "next";
import Link from "next/link";
import { Bookmark } from "lucide-react";
import { ToolCard } from "@/components/tools/tool-card";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { getUserFavoriteTools } from "@/lib/db/user-repo";

export const metadata: Metadata = {
  title: "Saved AI Tools & Favorites",
  description: "View and manage your bookmarked AI tools on AiFORALL.",
  alternates: { canonical: "/favorites" },
};

export const dynamic = "force-dynamic";

export default async function FavoritesPage() {
  const user = await getCurrentUser();
  const savedTools = user ? await getUserFavoriteTools(user.id) : [];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text)] flex items-center gap-2">
            <Bookmark className="h-6 w-6 text-[#7957FF]" />
            Saved Favorites
          </h1>
          <p className="text-sm text-[var(--muted)] mt-1">
            Quick access to AI tools you have bookmarked across the directory.
          </p>
        </div>
        {user && (
          <Link href="/dashboard?tab=collections">
            <Button variant="outline" size="sm">
              Manage Collections
            </Button>
          </Link>
        )}
      </div>

      {!user ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center space-y-4">
          <p className="text-base font-medium text-[var(--text)]">
            Sign in to sync your saved AI tools across devices.
          </p>
          <p className="text-sm text-[var(--muted)]">
            Bookmark tools from anywhere on AiFORALL and organize them into
            collections.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link href="/login?next=/favorites">
              <Button>Login</Button>
            </Link>
            <Link href="/signup">
              <Button variant="outline">Create Free Account</Button>
            </Link>
          </div>
        </div>
      ) : savedTools.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center space-y-4">
          <p className="text-base font-medium text-[var(--text)]">
            You haven&apos;t saved any AI tools yet.
          </p>
          <Link href="/discover">
            <Button>Explore AI Tools</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {savedTools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      )}
    </div>
  );
}
