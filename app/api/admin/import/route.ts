import { NextResponse } from "next/server";
import {
  type NormalizedScholarshipRow,
  type RawScholarshipInput,
  validateAndNormalizeRow,
} from "@/lib/admin-import";
import { getAuthorizedWriteClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const auth = await getAuthorizedWriteClient();
    if (!auth.client) {
      return NextResponse.json(
        { ok: false, error: auth.error },
        { status: auth.status }
      );
    }

    const body = (await request.json()) as
      | RawScholarshipInput[]
      | { scholarships?: RawScholarshipInput[] };

    const rawList = Array.isArray(body) ? body : body?.scholarships;
    if (!Array.isArray(rawList) || rawList.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Payload must contain a non-empty array of scholarships." },
        { status: 400 }
      );
    }

    const parsedRows = rawList.map((item, idx) =>
      validateAndNormalizeRow((item ?? {}) as RawScholarshipInput, idx + 1)
    );

    const invalidRows = parsedRows.filter((r) => !r.normalized);
    if (invalidRows.length > 0) {
      return NextResponse.json(
        {
          ok: false,
          error: `Validation failed on ${invalidRows.length} row(s).`,
          invalidRows: invalidRows.map((r) => ({
            rowIndex: r.rowIndex,
            errors: r.errors,
          })),
        },
        { status: 400 }
      );
    }

    const rowsToUpsert: NormalizedScholarshipRow[] = parsedRows.map(
      (r) => r.normalized!
    );

    const { data, error } = await auth.client
      .from("scholarships")
      .upsert(rowsToUpsert, { onConflict: "slug" })
      .select("id, slug, name");

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      count: data?.length ?? rowsToUpsert.length,
      items: data ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to import scholarships.",
      },
      { status: 500 }
    );
  }
}
