import { type NextRequest, NextResponse } from 'next/server';
import { respondToFriendRequest } from '@/lib/actions/groups/friend-requests';
import { readJsonBody, requireUserId } from '@/lib/api/auth';
import { friendRequestBodySchema } from '@/lib/api/contracts/social/friend-requests';
import { handleRouteError } from '@/lib/api/respond';
import { assertRateLimit } from '@/lib/infra/rate-limit/limiter/limiter';

export async function POST(request: NextRequest) {
  try {
    const actorId = await requireUserId();
    await assertRateLimit('friendRequest', { kind: 'user', value: actorId });
    const input = friendRequestBodySchema.parse(await readJsonBody(request));
    return NextResponse.json(await respondToFriendRequest(actorId, input));
  } catch (error) {
    return handleRouteError(error);
  }
}
