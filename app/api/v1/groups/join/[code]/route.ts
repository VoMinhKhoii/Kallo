import { type NextRequest, NextResponse } from 'next/server';
import {
  previewGroupLink,
  respondToGroupLink,
} from '@/lib/actions/chat-groups/links/links';
import { readJsonBody, requireUserId } from '@/lib/api/auth';
import { useGroupLinkSchema } from '@/lib/api/contracts/social/group-links';
import { handleRouteError } from '@/lib/api/respond';
import { uuidSchema } from '@/lib/core/validation/primitives';
import { assertRateLimit } from '@/lib/infra/rate-limit/limiter/limiter';

type Context = { params: Promise<{ code: string }> };

export async function GET(_request: NextRequest, { params }: Context) {
  try {
    const actorId = await requireUserId();
    const id = uuidSchema.parse((await params).code);
    return NextResponse.json(await previewGroupLink(actorId, id), {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest, { params }: Context) {
  try {
    const actorId = await requireUserId();
    await assertRateLimit('groupLinkRequest', { kind: 'user', value: actorId });
    const id = uuidSchema.parse((await params).code);
    const input = useGroupLinkSchema.parse(await readJsonBody(request));
    return NextResponse.json(await respondToGroupLink(actorId, id, input));
  } catch (error) {
    return handleRouteError(error);
  }
}
