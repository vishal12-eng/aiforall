import Link from "next/link";
import {
  ArrowRight,
  Award,
  Code2,
  Compass,
  ExternalLink,
  Flame,
  Newspaper,
  Rocket,
  Sparkles,
  Star,
  TrendingUp,
} from "lucide-react";
import { CategoryIcon } from "@/components/icons/category-icon";
import { NewsletterSection } from "@/components/home/newsletter-section";
import { PremiumHero } from "@/components/home/premium-hero";
import { DailyUpdatesBanner } from "@/components/tools/daily-updates-banner";
import { ToolCard } from "@/components/tools/tool-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getLaunchDigest,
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
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-1.5">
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
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text)] hover:text-[var(--muted)] transition-colors shrink-0"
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
    launchDigest,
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
    getLaunchDigest(),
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

      {/* Alwayzz-Inspired Editorial Hero Section */}
      <PremiumHero
        totalTools={stats.totalTools}
        totalCategories={stats.totalCategories}
        popularKeywords={POPULAR_KEYWORDS}
      />

      {/* Core Category Showcase Pills & Live Directory Metrics */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {HERO_CATEGORY_SHOWCASE.map((cat) => (
            <Link
              key={cat.slug}
              href={`/categories/${cat.slug}`}
              className="rounded-full border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 py-1.5 text-xs font-medium text-[var(--text)] hover:border-[var(--text)] hover:bg-[var(--text)] hover:text-[var(--bg)] transition-colors"
            >
              {cat.label}
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[var(--border)]/80 text-center">
          <div className="rounded-xl bg-[var(--surface-secondary)]/60 border border-[var(--border)] p-3.5">
            <div className="text-xl sm:text-2xl font-bold font-mono text-[var(--text)]">
              {stats.totalTools}
            </div>
            <div className="text-xs text-[var(--muted)] mt-0.5">
              Total AI Tools
            </div>
          </div>
          <div className="rounded-xl bg-[var(--surface-secondary)]/60 border border-[var(--border)] p-3.5">
            <div className="text-xl sm:text-2xl font-bold font-mono text-[var(--text)]">
              {stats.totalCategories}
            </div>
            <div className="text-xs text-[var(--muted)] mt-0.5">
              Total Categories
            </div>
          </div>
          <div className="rounded-xl bg-[var(--surface-secondary)]/60 border border-[var(--border)] p-3.5">
            <div className="text-xl sm:text-2xl font-bold font-mono text-[var(--text)]">
              {stats.totalTasks}
            </div>
            <div className="text-xs text-[var(--muted)] mt-0.5">
              Total Tasks
            </div>
          </div>
          <div className="rounded-xl bg-[var(--surface-secondary)]/60 border border-[var(--border)] p-3.5">
            <div className="text-xl sm:text-2xl font-bold font-mono text-[#17c964]">
              {stats.recentlyAddedTools}
            </div>
            <div className="text-xs text-[var(--muted)] mt-0.5">
              Recently Added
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

      {/* 2. Recently Added AI Tools (Daily & Weekly Updates) */}
      <section className="space-y-5">
        <SectionHeader
          title="Recently Added AI Tools"
          description="Newly verified AI platforms launched daily and weekly from AiFORALL updates."
          href="/recently-added"
          icon={<Rocket className="h-3.5 w-3.5" />}
        />
        <DailyUpdatesBanner digest={launchDigest} compact />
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
                className="group flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[var(--text)]/45 hover:bg-[var(--surface-secondary)]/60 transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-secondary)] text-[var(--text)] border border-[var(--border)]">
                    <CategoryIcon name={cat.icon} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--text)] truncate group-hover:text-[var(--muted)] transition-colors">
                      {cat.name}
                    </div>
                    <div className="text-xs text-[var(--muted)] font-mono">
                      {cat.tool_count ?? 0} tools
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[var(--muted)] group-hover:text-[var(--text)] shrink-0 transition-colors" />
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
              className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 hover:border-[var(--text)]/45 hover:bg-[var(--surface-secondary)]/60 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="text-sm font-semibold text-[var(--text)] group-hover:text-[var(--muted)] transition-colors leading-snug">
                  {task.name}
                </div>
                <p className="text-xs text-[var(--muted)] mt-2 line-clamp-2 leading-relaxed">
                  {task.description}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[var(--border)]/60 text-xs font-mono text-[var(--text)]">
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
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 hover:border-[var(--text)]/45 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-[var(--muted)] mb-2">
                  <Badge variant="default">{guide.category}</Badge>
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
              <div className="mt-4 text-xs font-medium text-[var(--text)]">
                Read guide →
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Full Directory Banner */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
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
