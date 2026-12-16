import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";
import { hasSession } from "@/lib/auth";
import { getDefaultState, isTrackerState } from "@/lib/state";

function database() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Brakuje DATABASE_URL.");
  return neon(url);
}

function apiError(message: string, status = 503) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  if (!(await hasSession())) return apiError("Zaloguj się ponownie.", 401);
  try {
    const sql = database();
    await sql`CREATE TABLE IF NOT EXISTS studio_tracker_state (
      id text PRIMARY KEY,
      data jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`INSERT INTO studio_tracker_state (id, data)
      VALUES ('main', ${JSON.stringify(getDefaultState())}::jsonb)
      ON CONFLICT (id) DO NOTHING`;
    const rows = await sql`SELECT data FROM studio_tracker_state WHERE id = 'main'`;
    return NextResponse.json(rows[0]?.data ?? getDefaultState(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Neon read failed:", error);
    return apiError("Nie udało się połączyć z Neon. Sprawdź DATABASE_URL.");
  }
}

export async function PUT(request: Request) {
  if (!(await hasSession())) return apiError("Zaloguj się ponownie.", 401);
  try {
    const body = await request.json();
    if (!isTrackerState(body)) return apiError("Dane aplikacji mają nieprawidłowy format.", 400);
    const serialized = JSON.stringify(body);
    if (serialized.length > 1_000_000) return apiError("Zapis przekracza limit rozmiaru.", 413);
    const sql = database();
    await sql`CREATE TABLE IF NOT EXISTS studio_tracker_state (
      id text PRIMARY KEY,
      data jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`INSERT INTO studio_tracker_state (id, data, updated_at)
      VALUES ('main', ${serialized}::jsonb, now())
      ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`;
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Neon write failed:", error);
    return apiError("Nie udało się zapisać danych w Neon.");
  }
}
