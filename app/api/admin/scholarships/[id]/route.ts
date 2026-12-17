import { NextResponse } from "next/server";
import { getAuthorizedWriteClient } from "@/lib/supabase/admin";

interface DeleteRouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(
  _request: Request,
  { params }: DeleteRouteContext
) {
  try {
    const auth = await getAuthorizedWriteClient();
    if (!auth.client) {
      return NextResponse.json(
        { ok: false, error: auth.error },
        { status: auth.status }
      );
    }

    const { id } = await params;
    if (!id) {
      return NextResponse.json(
        { ok: false, error: "Scholarship id is required." },
        { status: 400 }
      );
    }

    const { data, error } = await auth.client
      .from("scholarships")
      .delete()
      .eq("id", id)
      .select("id");

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }

    if (!data || data.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Scholarship not found or permission denied by RLS." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to delete scholarship.",
      },
      { status: 500 }
    );
  }
}
