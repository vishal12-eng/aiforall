import type {
  AIRequestItem,
  AdvertisementItem,
  Category,
  Collection,
  GuideItem,
  NotificationItem,
  Report,
  Review,
  Submission,
  TaskItem,
  Tool,
} from "@/types/database";

export function parseJsonArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map(String);
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function mapToolRow(row: Record<string, unknown>): Tool {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    logo_url: row.logo_url ? String(row.logo_url) : null,
    logo_source_url: row.logo_source_url ? String(row.logo_source_url) : null,
    logo_status: (row.logo_status
      ? String(row.logo_status)
      : row.logo_url
        ? "unverified"
        : "missing") as Tool["logo_status"],
    logo_format: row.logo_format ? String(row.logo_format) : null,
    logo_last_verified_at: row.logo_last_verified_at
      ? String(row.logo_last_verified_at)
      : null,
    logo_alt_text: row.logo_alt_text ? String(row.logo_alt_text) : null,
    logo_notes: row.logo_notes ? String(row.logo_notes) : null,
    description: String(row.description ?? ""),
    short_description: String(row.short_description ?? ""),
    website_url: String(row.website_url),
    category_id: String(row.category_id),
    category_name: row.category_name ? String(row.category_name) : undefined,
    category_slug: row.category_slug ? String(row.category_slug) : undefined,
    secondary_categories: parseJsonArray(row.secondary_categories),
    pricing_model: String(row.pricing_model) as Tool["pricing_model"],
    pricing_details: String(row.pricing_details ?? ""),
    starting_price: String(row.starting_price ?? ""),
    company_name: String(row.company_name ?? ""),
    launch_date: row.launch_date ? String(row.launch_date) : null,
    features: parseJsonArray(row.features),
    use_cases: parseJsonArray(row.use_cases),
    pros: parseJsonArray(row.pros),
    limitations: parseJsonArray(row.limitations),
    platforms: parseJsonArray(row.platforms),
    tags: parseJsonArray(row.tags),
    keywords: parseJsonArray(row.keywords),
    screenshots: parseJsonArray(row.screenshots),
    is_featured: Boolean(row.is_featured),
    is_sponsored: Boolean(row.is_sponsored),
    is_editors_choice: Boolean(row.is_editors_choice),
    is_trending: Boolean(row.is_trending),
    is_verified: Boolean(row.is_verified),
    is_free:
      row.is_free !== undefined
        ? Boolean(row.is_free)
        : row.pricing_model === "Free" || row.pricing_model === "Open Source",
    has_free_trial:
      row.has_free_trial !== undefined
        ? Boolean(row.has_free_trial)
        : row.pricing_model === "Free Trial",
    is_active: row.is_active === undefined ? true : Boolean(row.is_active),
    has_api: Boolean(row.has_api),
    is_open_source: Boolean(row.is_open_source),
    verification_status: (row.verification_status
      ? String(row.verification_status)
      : row.is_verified
        ? "verified"
        : "pending") as Tool["verification_status"],
    source_url: row.source_url ? String(row.source_url) : null,
    status: String(row.status) as Tool["status"],
    last_verified_at: row.last_verified_at ? String(row.last_verified_at) : null,
    published_at: String(row.published_at),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    save_count: Number(row.save_count ?? 0),
    review_count: Number(row.review_count ?? 0),
    average_rating:
      row.average_rating !== null && row.average_rating !== undefined
        ? Number(Number(row.average_rating).toFixed(1))
        : null,
    click_count: Number(row.click_count ?? 0),
    view_count: Number(row.view_count ?? 0),
    relevance_score:
      row.relevance_score !== undefined ? Number(row.relevance_score) : undefined,
  };
}

export function mapCategoryRow(row: Record<string, unknown>): Category {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description ?? ""),
    icon: String(row.icon ?? "Sparkles"),
    seo_title: row.seo_title ? String(row.seo_title) : null,
    seo_description: row.seo_description ? String(row.seo_description) : null,
    created_at: String(row.created_at),
    tool_count: Number(row.tool_count ?? 0),
  };
}

export function mapTaskRow(row: Record<string, unknown>): TaskItem {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description ?? ""),
    category_id: row.category_id ? String(row.category_id) : null,
    category_name: row.category_name ? String(row.category_name) : undefined,
    category_slug: row.category_slug ? String(row.category_slug) : undefined,
    is_popular: Boolean(row.is_popular),
    created_at: String(row.created_at),
    tool_count: Number(row.tool_count ?? 0),
  };
}

export function mapReviewRow(row: Record<string, unknown>): Review {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    user_name: row.user_name ? String(row.user_name) : "AiFORALL Member",
    user_avatar: row.user_avatar ? String(row.user_avatar) : null,
    tool_id: String(row.tool_id),
    tool_name: row.tool_name ? String(row.tool_name) : undefined,
    tool_slug: row.tool_slug ? String(row.tool_slug) : undefined,
    rating: Number(row.rating),
    comment: String(row.comment),
    status: String(row.status) as Review["status"],
    created_at: String(row.created_at),
  };
}

export function mapCollectionRow(row: Record<string, unknown>): Collection {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    name: String(row.name),
    description: String(row.description ?? ""),
    is_public: Boolean(row.is_public),
    created_at: String(row.created_at),
    item_count: Number(row.item_count ?? 0),
  };
}

export function mapSubmissionRow(row: Record<string, unknown>): Submission {
  return {
    id: String(row.id),
    user_id: row.user_id ? String(row.user_id) : null,
    submitter_email: String(row.submitter_email),
    tool_name: String(row.tool_name),
    website_url: String(row.website_url),
    logo_url: row.logo_url ? String(row.logo_url) : null,
    description: String(row.description),
    category_id: row.category_id ? String(row.category_id) : null,
    category_name: row.category_name ? String(row.category_name) : undefined,
    pricing_model: String(row.pricing_model || "Freemium") as Submission["pricing_model"],
    features: parseJsonArray(row.features),
    platforms: parseJsonArray(row.platforms),
    tags: parseJsonArray(row.tags),
    package_tier: String(row.package_tier || "standard") as Submission["package_tier"],
    status: String(row.status) as Submission["status"],
    admin_notes: String(row.admin_notes ?? ""),
    created_at: String(row.created_at),
    reviewed_at: row.reviewed_at ? String(row.reviewed_at) : null,
  };
}

export function mapReportRow(row: Record<string, unknown>): Report {
  return {
    id: String(row.id),
    user_id: row.user_id ? String(row.user_id) : null,
    tool_id: String(row.tool_id),
    tool_name: row.tool_name ? String(row.tool_name) : undefined,
    tool_slug: row.tool_slug ? String(row.tool_slug) : undefined,
    reason: String(row.reason),
    details: String(row.details ?? ""),
    status: String(row.status) as Report["status"],
    created_at: String(row.created_at),
  };
}

export function mapNotificationRow(row: Record<string, unknown>): NotificationItem {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    title: String(row.title),
    message: String(row.message),
    link: String(row.link ?? "/"),
    is_read: Boolean(row.is_read),
    created_at: String(row.created_at),
  };
}

export function mapAIRequestRow(row: Record<string, unknown>): AIRequestItem {
  return {
    id: String(row.id),
    user_id: row.user_id ? String(row.user_id) : null,
    user_name: row.user_name ? String(row.user_name) : "Community Member",
    title: String(row.title),
    description: String(row.description),
    category_id: row.category_id ? String(row.category_id) : null,
    category_name: row.category_name ? String(row.category_name) : undefined,
    upvotes: Number(row.upvotes ?? 1),
    status: String(row.status) as AIRequestItem["status"],
    fulfilled_tool_id: row.fulfilled_tool_id ? String(row.fulfilled_tool_id) : null,
    created_at: String(row.created_at),
  };
}

export function mapGuideRow(row: Record<string, unknown>): GuideItem {
  return {
    id: String(row.id),
    title: String(row.title),
    slug: String(row.slug),
    excerpt: String(row.excerpt),
    content: String(row.content),
    category: String(row.category),
    author_name: String(row.author_name),
    reading_time: String(row.reading_time),
    status: String(row.status) as GuideItem["status"],
    published_at: String(row.published_at),
    created_at: String(row.created_at),
  };
}

export function mapAdRow(row: Record<string, unknown>): AdvertisementItem {
  return {
    id: String(row.id),
    title: String(row.title),
    subtitle: String(row.subtitle ?? ""),
    sponsor_name: String(row.sponsor_name),
    target_url: String(row.target_url),
    placement: String(row.placement) as AdvertisementItem["placement"],
    status: String(row.status) as AdvertisementItem["status"],
    created_at: String(row.created_at),
  };
}
