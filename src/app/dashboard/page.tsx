import type { Metadata } from "next";
import ProfilePage from "@/app/profile/page";

export const metadata: Metadata = {
  title: "User Dashboard",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default ProfilePage;
