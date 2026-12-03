import crypto from "crypto";
import { cookies } from "next/headers";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  executeSql,
  hashPassword,
  queryOne,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "@/lib/db/local-db";
import type { Profile } from "@/types/database";

export const SESSION_COOKIE_NAME = "aiforall_session";

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

function mapLocalProfile(row: Record<string, unknown>): Profile {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    avatar_url: row.avatar_url ? String(row.avatar_url) : null,
    role: row.role === "admin" ? "admin" : "user",
    is_suspended: Boolean(row.is_suspended),
    bio: String(row.bio ?? ""),
    followed_categories: (() => {
      try {
        return JSON.parse(String(row.followed_categories || "[]"));
      } catch {
        return [];
      }
    })(),
    created_at: String(row.created_at),
  };
}

export async function getCurrentUser(): Promise<Profile | null> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return null;

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (!profile) {
        return {
          id: user.id,
          name:
            user.user_metadata?.name ||
            user.email?.split("@")[0] ||
            "AiFORALL Member",
          email: user.email || "",
          avatar_url: user.user_metadata?.avatar_url || null,
          role: "user",
          is_suspended: false,
          bio: "",
          followed_categories: [],
          created_at: user.created_at,
        };
      }
      if (profile.is_suspended) return null;
      return profile as Profile;
    } catch {
      return null;
    }
  }

  // Local SQLite session mode
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    const payload = verifySessionToken(token);
    if (!payload) return null;

    const row = await queryOne<Record<string, unknown>>(
      "SELECT * FROM profiles WHERE id = ?",
      [payload.userId]
    );
    if (!row || Number(row.is_suspended) === 1) return null;
    return mapLocalProfile(row);
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<Profile> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Authentication required.", 401);
  }
  if (user.is_suspended) {
    throw new AuthError("Your account has been suspended.", 403);
  }
  return user;
}

export async function requireAdmin(): Promise<Profile> {
  const user = await requireUser();
  if (user.role !== "admin") {
    throw new AuthError("Admin access required.", 403);
  }
  return user;
}

export async function signUpUser(params: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: Profile; needsVerification: boolean }> {
  const email = params.email.trim().toLowerCase();
  const name = params.name.trim();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password: params.password,
      options: {
        data: { name },
      },
    });
    if (error || !data.user) {
      throw new AuthError(error?.message || "Failed to create account.", 400);
    }
    return {
      user: {
        id: data.user.id,
        name,
        email,
        avatar_url: null,
        role: "user",
        is_suspended: false,
        bio: "",
        followed_categories: [],
        created_at: data.user.created_at,
      },
      needsVerification: !data.session,
    };
  }

  // Local SQLite auth
  const existing = await queryOne<{ id: string }>(
    "SELECT id FROM profiles WHERE LOWER(email) = ?",
    [email]
  );
  if (existing) {
    throw new AuthError("An account with this email already exists.", 409);
  }

  const userId = crypto.randomUUID();
  const now = new Date().toISOString();
  await executeSql(
    "INSERT INTO profiles (id, name, email, avatar_url, role, is_suspended, bio, followed_categories, created_at) VALUES (?, ?, ?, ?, 'user', 0, '', '[]', ?)",
    [userId, name, email, null, now]
  );
  await executeSql(
    "INSERT INTO local_auth (user_id, password_hash, email_verified) VALUES (?, ?, 1)",
    [userId, hashPassword(params.password)]
  );
  await executeSql(
    "INSERT INTO notifications (id, user_id, title, message, link, is_read, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)",
    [
      crypto.randomUUID(),
      userId,
      "Welcome to AiFORALL",
      "Explore AI tools by task, save favorites, and build your personal collections.",
      "/discover",
      now,
    ]
  );

  const token = signSessionToken({ userId, email, role: "user" });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
  });

  return {
    user: {
      id: userId,
      name,
      email,
      avatar_url: null,
      role: "user",
      is_suspended: false,
      bio: "",
      followed_categories: [],
      created_at: now,
    },
    needsVerification: false,
  };
}

export async function signInUser(params: {
  email: string;
  password: string;
}): Promise<Profile> {
  const email = params.email.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: params.password,
    });
    if (error || !data.user) {
      throw new AuthError(error?.message || "Invalid email or password.", 401);
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", data.user.id)
      .single();

    if (profile?.is_suspended) {
      await supabase.auth.signOut();
      throw new AuthError("Your account has been suspended.", 403);
    }
    return (
      (profile as Profile) ?? {
        id: data.user.id,
        name: data.user.email?.split("@")[0] || "Member",
        email: data.user.email || email,
        avatar_url: null,
        role: "user",
        is_suspended: false,
        bio: "",
        followed_categories: [],
        created_at: data.user.created_at,
      }
    );
  }

  const row = await queryOne<Record<string, unknown>>(
    `SELECT p.*, a.password_hash
     FROM profiles p
     JOIN local_auth a ON a.user_id = p.id
     WHERE LOWER(p.email) = ?`,
    [email]
  );

  if (!row || !verifyPassword(params.password, String(row.password_hash))) {
    throw new AuthError("Invalid email or password.", 401);
  }
  if (Number(row.is_suspended) === 1) {
    throw new AuthError("Your account has been suspended.", 403);
  }

  const profile = mapLocalProfile(row);
  const token = signSessionToken({
    userId: profile.id,
    email: profile.email,
    role: profile.role,
  });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
  });

  return profile;
}

export async function signOutUser(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
    return;
  }
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function requestPasswordReset(emailInput: string): Promise<void> {
  const email = emailInput.trim().toLowerCase();
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteUrl}/auth/callback?next=/profile`,
    });
    return;
  }
  const existing = await queryOne<{ id: string }>(
    "SELECT id FROM profiles WHERE LOWER(email) = ?",
    [email]
  );
  if (existing) {
    const resetToken = crypto.randomBytes(24).toString("hex");
    const expires = new Date(Date.now() + 3600 * 1000).toISOString();
    await executeSql(
      "UPDATE local_auth SET reset_token = ?, reset_expires_at = ? WHERE user_id = ?",
      [resetToken, expires, existing.id]
    );
  }
}
