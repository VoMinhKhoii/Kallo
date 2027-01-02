import { type NextRequest, NextResponse } from 'next/server';
import { getFriendshipStatus } from '@/lib/actions/groups/friendship';
import { resolveFriendInviter } from '@/lib/actions/invites/resolve';
import { handleRouteError } from '@/lib/api/respond';
import { Errors } from '@/lib/core/errors/catalog';
import { assertRateLimit } from '@/lib/infra/rate-limit/limiter/limiter';
import { getRequestIp } from '@/lib/infra/security/request-ip';
import { createClient } from '@/lib/infra/supabase/server';

/**
 * Read-only invite preview for the mobile connect screen. Resolves the inviter
 * from their link slug and reports the viewer's relationship to them WITHOUT
 * mutating anything — the recipient still has to tap Accept (which POSTs to
 * `../accept`). Mirrors the branch logic in `app/[locale]/invite/[slug]/page.tsx`
 * so the app can render the same connect / already / self / invalid / signed-out
 * states.
 *
 * Auth is OPTIONAL here: the web invite page is public, so an anonymous viewer
 * still sees the inviter's public identity (handle + display name only) — they
 * just get `signedOut: true` and the "sign in to connect" CTA instead of Accept.
 *
 * `status`:
 *   - `self`     → the slug is the viewer's own link
 *   - `accepted` → already connected
 *   - `none`     → connectable (show the Accept / sign-in CTA)
 * A blocked edge responds with the same 404 as an invalid slug in that session.
 * Public slug resolution still allows comparison with an anonymous or other
 * account's preview; this response only omits an explicit block reason.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;

    // Anonymous viewers are allowed here, so the IP key may be absent (in
    // production a null IP means the request did not come through Cloudflare).
    // Skip the guard rather than call it with zero keys — `inviteLookupIp` is
    // a memory-only flood breaker and its whole point is the per-IP bucket.
    const ip = getRequestIp(request);
    if (ip) {
      await assertRateLimit('inviteLookupIp', { kind: 'ip', value: ip });
    }

    const inviter = await resolveFriendInviter(slug);
    if (!inviter) {
      throw Errors.notFound('That invite link is invalid.');
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ inviter, status: 'none', signedOut: true });
    }

    let status: 'self' | 'accepted' | 'none';
    if (user.id === inviter.userId) {
      status = 'self';
    } else {
      const friendship = await getFriendshipStatus(user.id, inviter.userId);
      // Omit an explicit block reason for this viewer, using the invalid-link
      // response. Public previews in other sessions remain distinguishable.
      if (friendship === 'blocked') {
        throw Errors.notFound('That invite link is invalid.');
      }
      status = friendship === 'accepted' ? 'accepted' : 'none';
    }

    return NextResponse.json({ inviter, status, signedOut: false });
  } catch (error) {
    return handleRouteError(error);
  }
}
