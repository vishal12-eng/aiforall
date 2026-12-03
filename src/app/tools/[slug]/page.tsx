import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ToolDetailClient } from "@/components/tools/tool-detail-client";
import { getToolBySlug } from "@/lib/db/catalog-repo";
import { getSiteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { tool } = await getToolBySlug(slug);
  if (!tool) return { title: "Tool Not Found" };

  return {
    title: `${tool.name} — ${tool.category_name || "AI Tool"} Review & Pricing`,
    description: tool.short_description,
    alternates: { canonical: `/tools/${tool.slug}` },
    openGraph: {
      title: `${tool.name} on AiFORALL`,
      description: tool.short_description,
      url: `${getSiteUrl()}/tools/${tool.slug}`,
    },
  };
}

export default async function ToolDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { tool, reviews, alternatives, relatedTools } =
    await getToolBySlug(slug);

  if (!tool || tool.status !== "published") {
    notFound();
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: tool.name,
    applicationCategory: tool.category_name || "AI Application",
    operatingSystem: tool.platforms.join(", ") || "Web",
    description: tool.short_description,
    url: `${getSiteUrl()}/tools/${tool.slug}`,
    offers: {
      "@type": "Offer",
      category: tool.pricing_model,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ToolDetailClient
        tool={tool}
        initialReviews={reviews}
        alternatives={alternatives}
        relatedTools={relatedTools}
      />
    </>
  );
}
