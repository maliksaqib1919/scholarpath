import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import scholarshipsData from "@/data/scholarships.json";
import { mapScholarshipToRow } from "@/lib/supabase/db";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient as createServerClient } from "@/lib/supabase/server";
import type { Scholarship } from "@/lib/types";

async function getSeedClient() {
  const { supabaseUrl } = getSupabaseEnv();
  const secretKey =
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (secretKey) {
    return createSupabaseJsClient(supabaseUrl, secretKey, {
      auth: { persistSession: false },
    });
  }

  return await createServerClient();
}

export async function GET() {
  try {
    const supabase = await getSeedClient();
    const { count, error } = await supabase
      .from("scholarships")
      .select("id", { count: "exact", head: true });

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      seededCount: count ?? 0,
      message:
        "Send POST /api/seed to upsert scholarships from data/scholarships.json by slug.",
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to check seed state.",
      },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const supabase = await getSeedClient();
    const scholarships = scholarshipsData as Scholarship[];
    const rows = scholarships.map(mapScholarshipToRow);

    const { data, error } = await supabase
      .from("scholarships")
      .upsert(rows, { onConflict: "slug" })
      .select("id, slug");

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      count: data?.length ?? rows.length,
      items: data ?? rows.map((r) => ({ slug: r.slug })),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Seeding failed.",
      },
      { status: 500 }
    );
  }
}
