import { NextResponse } from "next/server";
import { makeSessionToken, SESSION_COOKIE, sessionCookieOptions, validPassword } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { password?: unknown };
    if (typeof body.password !== "string" || !validPassword(body.password)) {
      return NextResponse.json({ error: "Nieprawidłowe hasło." }, { status: 401 });
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, makeSessionToken(), sessionCookieOptions);
    return response;
  } catch {
    return NextResponse.json({ error: "Skonfiguruj APP_PASSWORD i SESSION_SECRET." }, { status: 503 });
  }
}
