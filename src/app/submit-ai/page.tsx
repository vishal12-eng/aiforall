import type { Metadata } from "next";
import { SubmitToolForm } from "@/components/submit/submit-form";
import { listCategories } from "@/lib/db/catalog-repo";

export const metadata: Metadata = {
  title: "Submit an AI Tool",
  description:
    "Submit your AI product to AiFORALL for editorial verification and task-based discovery.",
  alternates: { canonical: "/submit-ai" },
};

export const dynamic = "force-dynamic";

export default async function SubmitAIPage() {
  const categories = await listCategories();

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text)]">
          Submit Your AI Tool
        </h1>
        <p className="text-sm text-[var(--muted)] mt-1">
          Share your AI product with students, developers, creators, and teams
          searching by real tasks.
        </p>
      </div>
      <SubmitToolForm categories={categories} />
    </div>
  );
}
