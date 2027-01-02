import { type NextRequest, NextResponse } from 'next/server';
import { acceptInvitation } from '@/lib/actions/invites/invitation';
import { requireUserId } from '@/lib/api/auth';
import { handleRouteError } from '@/lib/api/respond';
import { assertRateLimit } from '@/lib/infra/rate-limit/limiter/limiter';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ ref: string }> }
) {
  try {
    const actorId = await requireUserId();
    await assertRateLimit('inviteAccept', { kind: 'user', value: actorId });
    const { ref } = await params;
    return NextResponse.json(await acceptInvitation(actorId, ref));
  } catch (error) {
    return handleRouteError(error);
  }
}
