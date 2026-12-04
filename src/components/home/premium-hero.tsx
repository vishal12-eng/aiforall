import Link from "next/link";
import { SmartSearch } from "@/components/search/smart-search";

const HERO_TICKER_ITEMS = [
  "AI Chatbots",
  "Coding Assistants",
  "Image Generation",
  "Creative Video",
  "Open Source",
];

const VERIFIED_DIRECTORY_BRANDS: Array<{
  name: string;
  slug: string;
  style: React.CSSProperties;
}> = [
  {
    name: "ChatGPT",
    slug: "chatgpt",
    style: { fontFamily: "var(--font-inter), sans-serif", fontWeight: 700, letterSpacing: "-0.04em" },
  },
  {
    name: "Claude",
    slug: "claude",
    style: { fontFamily: "var(--font-serif), Georgia, serif", fontWeight: 600, fontStyle: "italic" },
  },
  {
    name: "Gemini",
    slug: "google-gemini",
    style: { fontFamily: "var(--font-cursive), cursive", fontWeight: 700, fontSize: "24px" },
  },
  {
    name: "Perplexity",
    slug: "perplexity",
    style: { fontFamily: "Georgia, serif", fontWeight: 500 },
  },
  {
    name: "Midjourney",
    slug: "midjourney",
    style: { fontFamily: "system-ui, sans-serif", fontWeight: 800, letterSpacing: "-0.03em" },
  },
  {
    name: "Cursor",
    slug: "cursor",
    style: { fontFamily: "var(--font-inter), sans-serif", fontWeight: 700 },
  },
  {
    name: "ElevenLabs",
    slug: "elevenlabs",
    style: { fontFamily: "system-ui, sans-serif", fontWeight: 600 },
  },
  {
    name: "Runway",
    slug: "runway",
    style: { fontFamily: "Georgia, serif", fontWeight: 700 },
  },
  {
    name: "Notion AI",
    slug: "notion-ai",
    style: { fontFamily: "system-ui, sans-serif", fontWeight: 800 },
  },
  {
    name: "Hugging Face",
    slug: "hugging-face",
    style: { fontFamily: "var(--font-serif), Georgia, serif", fontWeight: 600 },
  },
];

const CURVE_INDICES = Array.from({ length: 20 }, (_, i) => i);
const TOP_CURVE_INDICES = Array.from({ length: 8 }, (_, i) => i);

export function PremiumHero({
  totalTools,
  totalCategories,
  popularKeywords,
}: {
  totalTools: number;
  totalCategories: number;
  popularKeywords: string[];
}) {
  const repeatedTicker = [
    ...HERO_TICKER_ITEMS,
    ...HERO_TICKER_ITEMS,
    ...HERO_TICKER_ITEMS,
    ...HERO_TICKER_ITEMS,
  ];
  const repeatedBrands = [
    ...VERIFIED_DIRECTORY_BRANDS,
    ...VERIFIED_DIRECTORY_BRANDS,
  ];

  return (
    <section aria-label="Featured Discovery Hero" className="hero-agency-shell">
      <div className="hero-agency-stage">
        {/* Left & Right 20 Animated Curved Pulse Lines (Desktop/Tablet) */}
        <div className="hero-curves-side hero-curves-left" aria-hidden="true">
          {CURVE_INDICES.map((i) => (
            <span
              key={`l-${i}`}
              className="hero-curve-arc"
              style={{
                width: `${60 + i * 10}px`,
                animationDelay: `${i * 0.25}s`,
              }}
            />
          ))}
        </div>

        <div className="hero-curves-side hero-curves-right" aria-hidden="true">
          {CURVE_INDICES.map((i) => (
            <span
              key={`r-${i}`}
              className="hero-curve-arc"
              style={{
                width: `${60 + i * 10}px`,
                animationDelay: `${i * 0.25}s`,
              }}
            />
          ))}
        </div>

        {/* Top Horizontal Curved Pulse Lines (Mobile <= 810px) */}
        <div className="hero-curves-top" aria-hidden="true">
          {TOP_CURVE_INDICES.map((i) => (
            <span
              key={`t-${i}`}
              className="hero-curve-top-arc"
              style={{
                width: `${120 + i * 28}px`,
                animationDelay: `${i * 0.35}s`,
              }}
            />
          ))}
        </div>

        <div className="hero-agency-content">
          {/* Smooth Editorial Capability Ticker */}
          <div className="hero-ticker-wrap" aria-label="Directory highlights">
            <div className="hero-ticker-track">
              {repeatedTicker.map((label, idx) => (
                <span key={`${label}-${idx}`} className="hero-ticker-item">
                  {label}
                </span>
              ))}
            </div>
          </div>

          <h1 className="hero-agency-heading">
            Discover AI tools{" "}
            <span className="hero-agency-highlight">aiforall</span>
            <sup className="hero-agency-reg">®</sup> on demand.
          </h1>

          <p className="hero-agency-subtitle">
            Explore {totalTools.toLocaleString()}+ officially verified AI tools
            across {totalCategories} categories — curated for founders,
            creators, developers, and teams.
          </p>

          {/* Two Editorial Pill CTA Buttons */}
          <div className="hero-cta-group">
            <Link href="/tools" className="hero-cta-primary">
              Explore All Tools ({totalTools.toLocaleString()})
            </Link>

            <Link href="/contact" className="hero-cta-secondary">
              <span className="hero-cta-avatar-wrap">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://framerusercontent.com/images/hfneFL6CHBi5BnNvCeOaqU9HqE4.png"
                  alt="AiFORALL Concierge"
                  width={40}
                  height={40}
                  className="hero-cta-avatar"
                />
                <span className="hero-cta-status-dot" aria-hidden="true" />
              </span>
              <span className="hero-cta-copy">
                <span className="hero-cta-secondary-title">
                  Get tool guidance
                </span>
                <span className="hero-cta-secondary-sub">
                  Contact or submit a tool
                </span>
              </span>
            </Link>
          </div>

          {/* Preserved Instant SmartSearch & Popular Discovery Chips */}
          <div className="hero-search-dock">
            <SmartSearch
              placeholder="What do you want to do with AI?"
              mode="auto"
              size="lg"
            />
            <div className="hero-popular-row">
              <span className="hero-popular-label">Popular:</span>
              {popularKeywords.map((kw) => (
                <Link
                  key={kw}
                  href={`/tools?q=${encodeURIComponent(kw)}`}
                  className="hero-popular-chip"
                >
                  {kw}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Gradient Blur */}
        <div className="hero-bottom-blur" aria-hidden="true" />
      </div>

      {/* Verified Directory Platforms Marquee Strip (honestly labeled as directory listings) */}
      <div className="hero-trusted-strip">
        <div className="hero-trusted-label">
          Verified AI platforms listed across our directory
        </div>
        <div className="hero-trusted-marquee-wrap">
          <div className="hero-trusted-track">
            {repeatedBrands.map((brand, idx) => (
              <Link
                key={`${brand.slug}-${idx}`}
                href={`/tools/${brand.slug}`}
                className="hero-trusted-item"
                style={brand.style}
              >
                {brand.name}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
