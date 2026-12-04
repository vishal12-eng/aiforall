import { z } from "zod";
import { sanitizeText } from "@/lib/utils";

const cleanString = (min: number, max: number) =>
  z
    .string()
    .transform((v) => sanitizeText(v))
    .pipe(z.string().min(min).max(max));

export const signUpSchema = z.object({
  name: cleanString(2, 80),
  email: z.string().trim().email().max(180),
  password: z.string().min(8).max(128),
});

export const signInSchema = z.object({
  email: z.string().trim().email().max(180),
  password: z.string().min(1).max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(180),
});

export const profileUpdateSchema = z.object({
  name: cleanString(2, 80).optional(),
  bio: z
    .string()
    .transform((v) => sanitizeText(v))
    .pipe(z.string().max(400))
    .optional(),
  avatar_url: z.string().url().max(500).nullable().optional(),
  followed_categories: z.array(z.string().max(80)).max(32).optional(),
});

export const submissionSchema = z.object({
  tool_name: cleanString(2, 100),
  website_url: z.string().trim().url().max(300),
  logo_url: z.string().trim().url().max(500).optional().or(z.literal("")),
  description: cleanString(20, 2000),
  category_id: z.string().min(1),
  pricing_model: z.enum([
    "Free",
    "Freemium",
    "Paid",
    "Free Trial",
    "Open Source",
    "Unknown",
  ]),
  verification_status: z.enum(["verified", "pending", "rejected"]).optional(),
  features: z.array(cleanString(2, 120)).max(15).default([]),
  platforms: z.array(cleanString(2, 40)).max(10).default(["Web App"]),
  tags: z.array(cleanString(1, 40)).max(12).default([]),
  submitter_email: z.string().trim().email().max(180),
  package_tier: z.enum(["standard", "featured", "sponsored"]).default("standard"),
});

export const reviewSchema = z.object({
  tool_id: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: cleanString(5, 1000),
});

export const reportSchema = z.object({
  tool_id: z.string().min(1),
  reason: cleanString(3, 120),
  details: z
    .string()
    .transform((v) => sanitizeText(v))
    .pipe(z.string().max(1000))
    .default(""),
});

export const collectionSchema = z.object({
  name: cleanString(2, 80),
  description: z
    .string()
    .transform((v) => sanitizeText(v))
    .pipe(z.string().max(300))
    .default(""),
  is_public: z.boolean().default(false),
});

export const newsletterSchema = z.object({
  email: z.string().trim().email().max(180),
});

export const aiRequestSchema = z.object({
  title: cleanString(5, 140),
  description: cleanString(10, 1000),
  category_id: z.string().nullable().optional(),
});

export const contactSchema = z.object({
  name: cleanString(2, 80),
  email: z.string().trim().email().max(180),
  subject: cleanString(3, 140),
  message: cleanString(10, 2000),
});

const logoUrlValidator = z
  .string()
  .trim()
  .max(500)
  .refine(
    (v) =>
      v === "" ||
      v.startsWith("https://") ||
      v.startsWith("http://") ||
      v.startsWith("/logos/"),
    "Logo URL must be a valid http(s) URL or /logos/ asset path"
  );

export const adminToolSchema = z.object({
  id: z.string().optional(),
  name: cleanString(2, 100),
  short_description: cleanString(10, 240),
  description: cleanString(20, 4000),
  website_url: z.string().trim().url().max(300),
  logo_url: logoUrlValidator.nullable().optional(),
  logo_source_url: z.string().trim().url().max(500).nullable().optional().or(z.literal("")),
  logo_status: z.enum(["verified", "unverified", "missing", "broken"]).optional(),
  logo_format: z.string().max(20).nullable().optional(),
  logo_alt_text: z.string().max(200).nullable().optional(),
  logo_notes: z.string().max(500).nullable().optional(),
  category_id: z.string().min(1),
  secondary_categories: z.array(z.string().max(80)).optional(),
  pricing_model: z.enum([
    "Free",
    "Freemium",
    "Paid",
    "Free Trial",
    "Open Source",
    "Unknown",
  ]),
  verification_status: z.enum(["verified", "pending", "rejected"]).optional(),
  pricing_details: z.string().max(300).optional(),
  starting_price: z.string().max(80).optional(),
  company_name: z.string().max(120).optional(),
  launch_date: z.string().max(40).nullable().optional(),
  features: z.array(z.string().max(120)).optional(),
  use_cases: z.array(z.string().max(120)).optional(),
  pros: z.array(z.string().max(120)).optional(),
  limitations: z.array(z.string().max(120)).optional(),
  platforms: z.array(z.string().max(40)).optional(),
  tags: z.array(z.string().max(40)).optional(),
  keywords: z.array(z.string().max(40)).optional(),
  screenshots: z.array(z.string().url()).optional(),
  is_featured: z.boolean().optional(),
  is_sponsored: z.boolean().optional(),
  is_editors_choice: z.boolean().optional(),
  is_trending: z.boolean().optional(),
  is_verified: z.boolean().optional(),
  is_active: z.boolean().optional(),
  has_api: z.boolean().optional(),
  is_open_source: z.boolean().optional(),
  source_url: z.string().max(500).nullable().optional(),
  status: z.enum(["draft", "pending", "published", "archived"]).optional(),
});

export const adminLogoUpdateSchema = z.object({
  toolId: z.string().min(1),
  logo_url: logoUrlValidator.nullable().optional(),
  logo_source_url: z.string().trim().url().max(500).nullable().optional().or(z.literal("")),
  logo_status: z.enum(["verified", "unverified", "missing", "broken"]),
  logo_format: z.string().max(20).nullable().optional(),
  logo_alt_text: z.string().max(200).nullable().optional(),
  logo_notes: z.string().max(500).nullable().optional(),
});

export const adminCategorySchema = z.object({
  id: z.string().optional(),
  name: cleanString(2, 80),
  description: cleanString(5, 400),
  icon: cleanString(1, 40).default("Sparkles"),
  seo_title: z.string().max(160).optional(),
  seo_description: z.string().max(300).optional(),
});
