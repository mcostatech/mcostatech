import { NextResponse, type NextRequest } from "next/server";
import { sessionClient } from "../../../../lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const db = await sessionClient();
  let destination = "/admin/login";

  if (db && code && code.length <= 512) {
    try {
      const { error } = await db.auth.exchangeCodeForSession(code);
      if (!error) {
        const { data } = await db.rpc("mct_is_admin");
        if (data) destination = "/admin/redefinir-senha";
        else await db.auth.signOut({ scope: "local" });
      }
    } catch {
      // Retorna à entrada administrativa se a confirmação não puder ser verificada.
    }
  }
  return new NextResponse(null, {
    status: 303,
    headers: { Location: destination, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}
