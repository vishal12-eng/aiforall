import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileClient } from "@/components/profile/profile-client";
import { getCurrentUser } from "@/lib/auth/session";
import { listCategories } from "@/lib/db/catalog-repo";
import {
  getUserFavoriteTools,
  listUserCollections,
  listUserReviews,
  listUserSubmissions,
} from "@/lib/db/user-repo";

export const metadata: Metadata = {
  title: "My Profile & Saved AI Tools",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/profile");
  }

  const sp = await searchParams;
  const tab =
    typeof sp.tab === "string" &&
    ["saved", "collections", "submissions", "reviews", "settings"].includes(
      sp.tab
    )
      ? (sp.tab as
          | "saved"
          | "collections"
          | "submissions"
          | "reviews"
          | "settings")
      : "saved";

  const [savedTools, collections, submissions, reviews, categories] =
    await Promise.all([
      getUserFavoriteTools(user.id),
      listUserCollections(user.id),
      listUserSubmissions(user.id),
      listUserReviews(user.id),
      listCategories(),
    ]);

  return (
    <ProfileClient
      initialProfile={user}
      initialSavedTools={savedTools}
      initialCollections={collections}
      initialSubmissions={submissions}
      initialReviews={reviews}
      categories={categories}
      initialTab={tab}
    />
  );
}
