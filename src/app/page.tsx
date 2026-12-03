import Link from "next/link";
import {
  ArrowRight,
  Award,
  Code2,
  Compass,
  ExternalLink,
  Flame,
  LayoutGrid,
  Newspaper,
  Rocket,
  Sparkles,
  Star,
  TrendingUp,
} from "lucide-react";
import { CategoryIcon } from "@/components/icons/category-icon";
import { NewsletterSection } from "@/components/home/newsletter-section";
import { SmartSearch } from "@/components/search/smart-search";
import { ToolCard } from "@/components/tools/tool-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getPlatformStats,
  listActiveAds,
  listCategories,
  listGuides,
  listTasks,
  listTools,
} from "@/lib/db/catalog-repo";
import { getSiteUrl } from "@/lib/env";
import { formatDate } from "@/lib/utils";
import type { Tool } from "@/types/database";

export const dynamic = "force-dynamic";

const HERO_CATEGORY_SHOWCASE = [
  { label: "AI Chatbots", slug: "ai-chatbots" },
  { label: "AI Image Generation", slug: "ai-image-generation" },
  { label: "AI Video Generation", slug: "ai-video-generation" },
  { label: "AI Writing", slug: "ai-writing" },
  { label: "AI Coding", slug: "ai-coding-assistants" },
  { label: "AI Automation", slug: "ai-automation" },
  { label: "AI Productivity", slug: "ai-productivity" },
  { label: "AI Marketing", slug: "ai-marketing" },
  { label: "AI Voice", slug: "ai-voice-generation" },
  { label: "AI Research", slug: "ai-research" },
  { label: "AI Business", slug: "ai-business-intelligence" },
  { label: "AI Education", slug: "ai-education" },
];

const POPULAR_KEYWORDS = [
  "AI Coding",
  "Create YouTube thumbnails",
  "Build website without coding",
  "Free Voice Generator",
  "AI Video",
];

function SectionHeader({
  title,
  description,
  href,
  linkLabel = "View all",
  icon,
}: {
  title: string;
  description: string;
  href: string;
  linkLabel?: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#20D5F2] mb-1.5">
          {icon}
          <span>{title}</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text)] tracking-tight">
          {title}
        </h2>
        <p className="text-sm text-[var(--muted)] mt-1">{description}</p>
      </div>
      <Link
        href={href}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#7957FF] hover:text-[#20D5F2] transition-colors shrink-0"
      >
        {linkLabel}
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

function ToolGrid({ tools }: { tools: Tool[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {tools.map((tool) => (
        <ToolCard key={tool.id} tool={tool} />
      ))}
    </div>
  );
}

export default async function HomePage() {
  const [
    stats,
    trendingRes,
    recentlyAddedRes,
    featuredRes,
    popularRes,
    freeRes,
    openSourceRes,
    editorsRes,
    categories,
    popularTasks,
    guides,
    banners,
  ] = await Promise.all([
    getPlatformStats(),
    listTools({ trending: true, sort: "popular", limit: 6 }),
    listTools({ sort: "newest", limit: 6 }),
    listTools({ featured: true, limit: 6 }),
    listTools({ sort: "popular", limit: 6 }),
    listTools({ freeOnly: true, sort: "newest", limit: 6 }),
    listTools({ openSourceOnly: true, sort: "popular", limit: 6 }),
    listTools({ editorsChoice: true, limit: 6 }),
    listCategories(),
    listTasks({ popularOnly: true }),
    listGuides(),
    listActiveAds("homepage_banner"),
  ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "AiFORALL",
    url: getSiteUrl(),
    description: "Discover AI. Unlock Possibilities.",
    potentialAction: {
      "@type": "SearchAction",
      target: `${getSiteUrl()}/tools?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Hero Section */}
      <section className="relative rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-5 py-10 sm:px-10 sm:py-14 overflow-hidden">
        <div
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-64 w-full max-w-[36rem] rounded-full bg-[#7957FF]/10 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative max-w-4xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#7957FF]/35 bg-[#7957FF]/10 px-3.5 py-1 text-xs font-medium text-[#A78BFA]">
            <Sparkles className="h-3.5 w-3.5 text-[#20D5F2]" />
            AiFORALL · Discover AI. Unlock Possibilities.
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text)] leading-[1.15]">
            Discover the Best AI Tools for Everything.
          </h1>
          <p className="text-base sm:text-lg text-[var(--muted)] max-w-2xl mx-auto leading-relaxed">
            Find the right AI tools for your work, creativity, business and
            everyday tasks.
          </p>

          <div className="max-w-2xl mx-auto pt-1 space-y-3">
            <SmartSearch
              placeholder="What do you want to do with AI?"
              mode="auto"
              size="lg"
            />
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="text-[var(--muted)]">Popular:</span>
              {POPULAR_KEYWORDS.map((kw) => (
                <Link
                  key={kw}
                  href={`/tools?q=${encodeURIComponent(kw)}`}
                  className="rounded-lg border border-[var(--border)] bg-[var(--bg)]/70 px-2.5 py-1 text-[var(--muted)] hover:text-[var(--text)] hover:border-[#20D5F2]/60 transition-colors"
                >
                  {kw}
                </Link>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link href="/tools">
              <Button size="lg">
                <Compass className="h-4 w-4" />
                Explore All AI Tools ({stats.totalTools})
              </Button>
            </Link>
            <Link href="/categories">
              <Button variant="outline" size="lg">
                <LayoutGrid className="h-4 w-4" />
                Browse All Categories ({stats.totalCategories})
              </Button>
            </Link>
          </div>

          {/* 12 Core Category Showcase Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
            {HERO_CATEGORY_SHOWCASE.map((cat) => (
              <Link
                key={cat.slug}
                href={`/categories/${cat.slug}`}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)]/70 px-3 py-1.5 text-xs font-medium text-[var(--text)] hover:border-[#7957FF] hover:text-[#A78BFA] transition-colors"
              >
                {cat.label}
              </Link>
            ))}
          </div>

          {/* Live Database Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 border-t border-[var(--border)]/80">
            <div className="rounded-xl bg-[var(--bg)]/70 border border-[var(--border)] p-3.5">
              <div className="text-xl sm:text-2xl font-bold font-mono text-[var(--text)]">
                {stats.totalTools}
              </div>
              <div className="text-xs text-[var(--muted)] mt-0.5">
                Total AI Tools
              </div>
            </div>
            <div className="rounded-xl bg-[var(--bg)]/70 border border-[var(--border)] p-3.5">
              <div className="text-xl sm:text-2xl font-bold font-mono text-[var(--text)]">
                {stats.totalCategories}
              </div>
              <div className="text-xs text-[var(--muted)] mt-0.5">
                Total Categories
              </div>
            </div>
            <div className="rounded-xl bg-[var(--bg)]/70 border border-[var(--border)] p-3.5">
              <div className="text-xl sm:text-2xl font-bold font-mono text-[var(--text)]">
                {stats.totalTasks}
              </div>
              <div className="text-xs text-[var(--muted)] mt-0.5">
                Total Tasks
              </div>
            </div>
            <div className="rounded-xl bg-[var(--bg)]/70 border border-[var(--border)] p-3.5">
              <div className="text-xl sm:text-2xl font-bold font-mono text-[#20D5F2]">
                {stats.recentlyAddedTools}
              </div>
              <div className="text-xs text-[var(--muted)] mt-0.5">
                Recently Added
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Active Homepage Sponsored Banner */}
      {banners.length > 0 && (
        <section className="rounded-2xl border border-amber-500/35 bg-amber-500/5 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge variant="warning">Sponsored</Badge>
              <span className="text-xs text-[var(--muted)]">
                {banners[0].sponsor_name}
              </span>
            </div>
            <h3 className="font-semibold text-[var(--text)]">
              {banners[0].title}
            </h3>
            {banners[0].subtitle && (
              <p className="text-sm text-[var(--muted)]">
                {banners[0].subtitle}
              </p>
            )}
          </div>
          <a
            href={banners[0].target_url}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0"
          >
            <Button variant="outline" size="sm">
              Learn More <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </a>
        </section>
      )}

      {/* 1. Trending AI Tools */}
      <section>
        <SectionHeader
          title="Trending AI Tools"
          description="Tools gaining momentum through real engagement, clicks, and saves."
          href="/trending"
          icon={<Flame className="h-3.5 w-3.5" />}
        />
        <ToolGrid tools={trendingRes.tools} />
      </section>

      {/* 2. Recently Added AI Tools */}
      <section>
        <SectionHeader
          title="Recently Added AI Tools"
          description="Newly verified AI platforms ordered by publication date."
          href="/recently-added"
          icon={<Rocket className="h-3.5 w-3.5" />}
        />
        <ToolGrid tools={recentlyAddedRes.tools} />
      </section>

      {/* 3. Featured AI Tools */}
      {featuredRes.tools.length > 0 && (
        <section>
          <SectionHeader
            title="Featured AI Tools"
            description="Highlighted sponsored and editorial-spotlight AI platforms."
            href="/tools?featured=true"
            icon={<Star className="h-3.5 w-3.5" />}
          />
          <ToolGrid tools={featuredRes.tools} />
        </section>
      )}

      {/* 4. Most Popular AI Tools */}
      <section>
        <SectionHeader
          title="Most Popular AI Tools"
          description="Top tools ranked by community engagement and outbound activity."
          href="/popular"
          icon={<TrendingUp className="h-3.5 w-3.5" />}
        />
        <ToolGrid tools={popularRes.tools} />
      </section>

      {/* 5. Free AI Tools */}
      <section>
        <SectionHeader
          title="Free AI Tools"
          description="Verified Free and Open Source AI tools you can start using today."
          href="/pricing/free"
          icon={<Sparkles className="h-3.5 w-3.5" />}
        />
        <ToolGrid tools={freeRes.tools} />
      </section>

      {/* 6. Open Source AI Tools */}
      <section>
        <SectionHeader
          title="Open Source AI Tools"
          description="Open-weight models, self-hosted automation, agent frameworks, and developer tools."
          href="/open-source"
          icon={<Code2 className="h-3.5 w-3.5" />}
        />
        <ToolGrid tools={openSourceRes.tools} />
      </section>

      {/* 7. Explore by Category */}
      <section>
        <SectionHeader
          title="Explore by Category"
          description={`Browse all ${categories.length} specialized AI tool categories with live tool counts.`}
          href="/categories"
          linkLabel={`Browse All ${categories.length} Categories`}
          icon={<Compass className="h-3.5 w-3.5" />}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {categories
            .filter((c) => (c.tool_count ?? 0) > 0)
            .slice(0, 12)
            .map((cat) => (
              <Link
                key={cat.id}
                href={`/categories/${cat.slug}`}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[#7957FF]/60 hover:bg-[var(--surface-secondary)]/50 transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7957FF]/12 text-[#A78BFA] border border-[#7957FF]/25">
                    <CategoryIcon name={cat.icon} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--text)] truncate group-hover:text-[#7957FF] transition-colors">
                      {cat.name}
                    </div>
                    <div className="text-xs text-[var(--muted)] font-mono">
                      {cat.tool_count ?? 0} tools
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[var(--muted)] group-hover:text-[#7957FF] shrink-0 transition-colors" />
              </Link>
            ))}
        </div>
      </section>

      {/* 8. Explore by Task */}
      <section>
        <SectionHeader
          title="Explore by Task"
          description="Start from what you want to achieve and match the best AI tools."
          href="/tasks"
          linkLabel="Explore all tasks"
          icon={<Sparkles className="h-3.5 w-3.5" />}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {popularTasks.slice(0, 8).map((task) => (
            <Link
              key={task.id}
              href={`/tasks/${task.slug}`}
              className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 hover:border-[#20D5F2]/60 hover:bg-[var(--surface-secondary)]/50 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="text-sm font-semibold text-[var(--text)] group-hover:text-[#20D5F2] transition-colors leading-snug">
                  {task.name}
                </div>
                <p className="text-xs text-[var(--muted)] mt-2 line-clamp-2 leading-relaxed">
                  {task.description}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[var(--border)]/60 text-xs font-mono text-[#20D5F2]">
                {task.tool_count ?? 0} matched tools →
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 9. Editor's Picks */}
      <section>
        <SectionHeader
          title="Editor's Picks"
          description="Hand-picked AI platforms vetted by the AiFORALL editorial team."
          href="/tools?editorsChoice=true"
          icon={<Award className="h-3.5 w-3.5" />}
        />
        <ToolGrid tools={editorsRes.tools} />
      </section>

      {/* AI News and Guides */}
      <section>
        <SectionHeader
          title="AI News and Guides"
          description="Practical playbooks, comparisons, and tutorials for modern AI workflows."
          href="/community"
          linkLabel="Read all guides"
          icon={<Newspaper className="h-3.5 w-3.5" />}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {guides.slice(0, 4).map((guide) => (
            <Link
              key={guide.id}
              href={`/community#${guide.slug}`}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 hover:border-[#7957FF]/60 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-[var(--muted)] mb-2">
                  <Badge variant="primary">{guide.category}</Badge>
                  <span>{guide.reading_time}</span>
                  <span>·</span>
                  <span>{formatDate(guide.published_at)}</span>
                </div>
                <h3 className="text-base font-semibold text-[var(--text)]">
                  {guide.title}
                </h3>
                <p className="text-sm text-[var(--muted)] mt-2 line-clamp-2">
                  {guide.excerpt}
                </p>
              </div>
              <div className="mt-4 text-xs font-medium text-[#7957FF]">
                Read guide →
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Full Directory Banner */}
      <section className="rounded-2xl border border-[#7957FF]/35 bg-[#7957FF]/10 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text)]">
            Explore All {stats.totalTools} Verified AI Tools
          </h2>
          <p className="text-sm text-[var(--muted)] mt-1">
            Browse the complete alphabetical A–Z directory across{" "}
            {stats.totalCategories} categories with pricing, platform, API, and
            open-source filters.
          </p>
        </div>
        <Link href="/tools" className="shrink-0">
          <Button size="lg">Open Full Directory</Button>
        </Link>
      </section>

      {/* Newsletter Subscription */}
      <NewsletterSection />
    </div>
  );
}
