import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import scholarshipsData from "@/data/scholarships.json";
import {
  mapScholarshipToCoreRow,
  mapScholarshipToRow,
} from "@/lib/supabase/db";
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
        "Send POST /api/seed to upsert enriched scholarships from data/scholarships.json by slug.",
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
    const richRows = scholarships.map(mapScholarshipToRow);

    const { data, error } = await supabase
      .from("scholarships")
      .upsert(richRows, { onConflict: "slug" })
      .select("id, slug");

    if (!error) {
      return NextResponse.json({
        ok: true,
        count: data?.length ?? richRows.length,
        enriched: true,
        items: data ?? richRows.map((r) => ({ slug: r.slug })),
      });
    }

    // If migration 002 columns are not yet present in Supabase, fall back cleanly to core columns
    if (
      error.message.includes("schema cache") ||
      error.message.includes("column")
    ) {
      const coreRows = scholarships.map(mapScholarshipToCoreRow);
      const { data: coreData, error: coreError } = await supabase
        .from("scholarships")
        .upsert(coreRows, { onConflict: "slug" })
        .select("id, slug");

      if (coreError) {
        return NextResponse.json(
          { ok: false, error: coreError.message },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        count: coreData?.length ?? coreRows.length,
        enriched: false,
        migrationPending: true,
        warning:
          "Seeded core columns. Run supabase/migrations/002_rich_scholarship_fields.sql in Supabase SQL Editor and re-run /api/seed to store rich fields in DB.",
      });
    }

    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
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
