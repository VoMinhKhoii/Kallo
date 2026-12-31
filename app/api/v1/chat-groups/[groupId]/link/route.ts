import { type NextRequest, NextResponse } from 'next/server';
import {
  manageGroupLink,
  readGroupLink,
} from '@/lib/actions/chat-groups/links/links';
import { readJsonBody, requireUserId } from '@/lib/api/auth';
import { manageGroupLinkSchema } from '@/lib/api/contracts/social/group-links';
import { handleRouteError } from '@/lib/api/respond';
import { uuidSchema } from '@/lib/core/validation/primitives';
import { assertRateLimit } from '@/lib/infra/rate-limit/limiter/limiter';

type Context = { params: Promise<{ groupId: string }> };

export async function GET(_request: NextRequest, { params }: Context) {
  try {
    const actorId = await requireUserId();
    const id = uuidSchema.parse((await params).groupId);
    return NextResponse.json(await readGroupLink(actorId, id), {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest, { params }: Context) {
  try {
    const actorId = await requireUserId();
    await assertRateLimit('groupLinkManage', { kind: 'user', value: actorId });
    const id = uuidSchema.parse((await params).groupId);
    const input = manageGroupLinkSchema.parse(await readJsonBody(request));
    return NextResponse.json(await manageGroupLink(actorId, id, input));
  } catch (error) {
    return handleRouteError(error);
  }
}
