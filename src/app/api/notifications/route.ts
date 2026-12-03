import { NextResponse } from "next/server";
import { getCurrentUser, requireUser } from "@/lib/auth/session";
import {
  listUserNotifications,
  markNotificationsRead,
} from "@/lib/db/user-repo";
import { handleApiError } from "@/lib/http";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ notifications: [], unreadCount: 0 });
    const notifications = await listUserNotifications(user.id);
    return NextResponse.json({
      notifications,
      unreadCount: notifications.filter((n) => !n.is_read).length,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH() {
  try {
    const user = await requireUser();
    await markNotificationsRead(user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
