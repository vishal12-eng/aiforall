export type PricingModel =
  | "Free"
  | "Freemium"
  | "Paid"
  | "Free Trial"
  | "Open Source"
  | "Unknown";

export type VerificationStatus = "verified" | "pending" | "rejected";
export type LogoStatus = "verified" | "unverified" | "missing" | "broken";
export type LaunchWindow = "all" | "daily" | "weekly" | "monthly";

export type PlatformType =
  | "Web"
  | "Windows"
  | "Mac"
  | "Linux"
  | "Android"
  | "iOS"
  | "Chrome Extension"
  | "API"
  | "VS Code"
  | "CLI"
  | "Self Hosted";

export type UserRole = "user" | "admin";
export type ToolStatus = "draft" | "pending" | "published" | "archived";
export type SubmissionStatus = "pending" | "approved" | "rejected";
export type ReviewStatus = "published" | "flagged" | "removed";
export type ReportStatus = "open" | "resolved" | "dismissed";

export interface Profile {
  id: string;
  name: string;
  email: string;
  avatar_url: string | null;
  role: UserRole;
  is_suspended: boolean;
  bio: string;
  followed_categories: string[];
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  seo_title?: string | null;
  seo_description?: string | null;
  created_at: string;
  tool_count?: number;
}

export interface TaskItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  category_id: string | null;
  category_name?: string;
  category_slug?: string;
  is_popular: boolean;
  created_at: string;
  tool_count?: number;
}

export interface Tool {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  logo_source_url: string | null;
  logo_status: LogoStatus;
  logo_format: string | null;
  logo_last_verified_at: string | null;
  logo_alt_text: string | null;
  logo_notes: string | null;
  description: string;
  short_description: string;
  website_url: string;
  category_id: string;
  category_name?: string;
  category_slug?: string;
  secondary_categories: string[];
  pricing_model: PricingModel;
  pricing_details: string;
  starting_price: string;
  company_name: string;
  launch_date: string | null;
  features: string[];
  use_cases: string[];
  pros: string[];
  limitations: string[];
  platforms: string[];
  tags: string[];
  keywords: string[];
  screenshots: string[];
  is_featured: boolean;
  is_sponsored: boolean;
  is_editors_choice: boolean;
  is_trending: boolean;
  is_verified: boolean;
  is_free: boolean;
  has_free_trial: boolean;
  is_active: boolean;
  has_api: boolean;
  is_open_source: boolean;
  verification_status: VerificationStatus;
  source_url: string | null;
  status: ToolStatus;
  last_verified_at: string | null;
  published_at: string;
  created_at: string;
  updated_at: string;
  save_count?: number;
  review_count?: number;
  average_rating?: number | null;
  click_count?: number;
  view_count?: number;
  relevance_score?: number;
}

export interface ImportLogItem {
  id: string;
  source_type: string;
  source_name: string;
  total_processed: number;
  imported_count: number;
  skipped_duplicates: number;
  status: string;
  notes: string;
  created_by: string | null;
  created_at: string;
}

export interface DailyUpdateItem {
  id: string;
  update_date: string;
  window_type: "daily" | "weekly" | "manual";
  title: string;
  summary: string;
  tools_added: number;
  verified_logos: number;
  sources_checked: Array<{ source: string; fetched: number; added: number }>;
  added_tool_slugs: string[];
  status: string;
  created_at: string;
}

export interface Review {
  id: string;
  user_id: string;
  user_name?: string;
  user_avatar?: string | null;
  tool_id: string;
  tool_name?: string;
  tool_slug?: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  created_at: string;
}

export interface Collection {
  id: string;
  user_id: string;
  name: string;
  description: string;
  is_public: boolean;
  created_at: string;
  tools?: Tool[];
  item_count?: number;
}

export interface Submission {
  id: string;
  user_id: string | null;
  submitter_email: string;
  tool_name: string;
  website_url: string;
  logo_url: string | null;
  description: string;
  category_id: string | null;
  category_name?: string;
  pricing_model: PricingModel;
  features: string[];
  platforms: string[];
  tags: string[];
  package_tier: "standard" | "featured" | "sponsored";
  status: SubmissionStatus;
  admin_notes: string;
  created_at: string;
  reviewed_at: string | null;
}

export interface Report {
  id: string;
  user_id: string | null;
  tool_id: string;
  tool_name?: string;
  tool_slug?: string;
  reason: string;
  details: string;
  status: ReportStatus;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

export interface AIRequestItem {
  id: string;
  user_id: string | null;
  user_name?: string;
  title: string;
  description: string;
  category_id: string | null;
  category_name?: string;
  upvotes: number;
  status: "open" | "fulfilled";
  fulfilled_tool_id: string | null;
  created_at: string;
}

export interface GuideItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  author_name: string;
  reading_time: string;
  status: "draft" | "published";
  published_at: string;
  created_at: string;
}

export interface AdvertisementItem {
  id: string;
  title: string;
  subtitle: string;
  sponsor_name: string;
  target_url: string;
  placement: "homepage_banner" | "sidebar" | "category_sponsored";
  status: "active" | "paused";
  created_at: string;
}

export interface PlatformStats {
  totalTools: number;
  totalCategories: number;
  totalTasks: number;
  recentlyAddedTools: number;
}

export interface ToolQueryOptions {
  search?: string;
  category?: string;
  pricing?: string;
  platform?: string;
  letter?: string;
  sort?:
    | "newest"
    | "popular"
    | "most_saved"
    | "highest_rated"
    | "alphabetical"
    | "alphabetical_desc"
    | "trending";
  featured?: boolean;
  trending?: boolean;
  editorsChoice?: boolean;
  freeOnly?: boolean;
  openSourceOnly?: boolean;
  verifiedOnly?: boolean;
  hasApiOnly?: boolean;
  includeInactive?: boolean;
  taskSlug?: string;
  launchWindow?: LaunchWindow;
  status?: ToolStatus | "all";
  page?: number;
  limit?: number;
}
