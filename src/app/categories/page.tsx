import type { Metadata } from "next";
import Link from "next/link";
import { CategoriesClient } from "@/components/categories/categories-client";
import { listCategories } from "@/lib/db/catalog-repo";

export const metadata: Metadata = {
  title: "All AI Tool Categories",
  description:
    "Browse all AI tool categories on AiFORALL—from AI Chatbots, Agents, and MCP Servers to Coding, Video, Healthcare, and Robotics.",
  alternates: { canonical: "/categories" },
};

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const categories = await listCategories();

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <nav aria-label="Breadcrumb" className="text-xs text-[var(--muted)] mb-2">
          <Link href="/" className="hover:text-[var(--text)]">
            Home
          </Link>{" "}
          / <span className="text-[var(--text)]">Categories</span>
        </nav>
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text)]">
          All AI Categories ({categories.length})
        </h1>
        <p className="text-sm text-[var(--muted)] mt-1">
          Explore every specialized domain in the AiFORALL directory with live
          tool counts.
        </p>
      </div>

      <CategoriesClient categories={categories} />
    </div>
  );
}
