import { type NextRequest, NextResponse } from 'next/server';
import {
  invitationUnavailable,
  previewInvitation,
} from '@/lib/actions/invites/invitation';
import { handleRouteError } from '@/lib/api/respond';
import { getRequestUser } from '@/lib/infra/auth/session';
import { assertRateLimit } from '@/lib/infra/rate-limit/limiter/limiter';
import { getRequestIp } from '@/lib/infra/security/request-ip';

type Context = { params: Promise<{ ref: string }> };

export async function GET(request: NextRequest, { params }: Context) {
  try {
    const ip = getRequestIp(request);
    if (ip) await assertRateLimit('inviteLookupIp', { kind: 'ip', value: ip });
    const { ref } = await params;
    const viewer = await getRequestUser();
    const invitation = await previewInvitation(ref, viewer?.id ?? null);
    if (!invitation) throw invitationUnavailable();
    return NextResponse.json(invitation, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
