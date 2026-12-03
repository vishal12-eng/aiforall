import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "@/lib/auth/session";

export function handleApiError(err: unknown) {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: err.issues[0]?.message || "Invalid input provided.",
        issues: err.issues,
      },
      { status: 400 }
    );
  }
  if (err instanceof Error) {
    const status = err.message.toLowerCase().includes("already exists")
      ? 409
      : 400;
    return NextResponse.json({ error: err.message }, { status });
  }
  return NextResponse.json(
    { error: "An unexpected server error occurred." },
    { status: 500 }
  );
}
