import { createClient } from "@/lib/supabase/server";

/**
 * Who the cookie says is signed in, without the round trip `authUser` can cost.
 * The token is not verified, so nothing about access may depend on this.
 */
export async function claimedUserId(): Promise<string | null> {
  const supabase = await createClient();
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return null;
    const claims = Buffer.from(data.session.access_token.split(".")[1], "base64url").toString();
    return JSON.parse(claims).sub ?? null;
  } catch {
    return null;
  }
}
