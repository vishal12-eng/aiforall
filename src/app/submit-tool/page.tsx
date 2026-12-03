import type { Metadata } from "next";
import SubmitAIPage from "@/app/submit-ai/page";

export const metadata: Metadata = {
  title: "Submit an AI Tool",
  description:
    "Submit your AI product to AiFORALL for editorial review and task-based discovery.",
  alternates: { canonical: "/submit-tool" },
};

export const dynamic = "force-dynamic";

export default SubmitAIPage;
