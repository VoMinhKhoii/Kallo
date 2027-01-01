import { type NextRequest, NextResponse } from 'next/server';
import { leaveChatGroup } from '@/lib/actions/chat-groups/membership';
import { transferAndLeave } from '@/lib/actions/chat-groups/transfer';
import { readJsonBody, requireUserId } from '@/lib/api/auth';
import { transferGroupBodySchema } from '@/lib/api/contracts/social/chat-groups';
import { handleRouteError } from '@/lib/api/respond';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  try {
    const actorId = await requireUserId();
    const { groupId } = await params;
    const { newOwnerUserId } = transferGroupBodySchema.parse(
      await readJsonBody(request)
    );
    return NextResponse.json(
      await transferAndLeave(actorId, { groupId, newOwnerUserId })
    );
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  try {
    const actorId = await requireUserId();
    const { groupId } = await params;
    return NextResponse.json(await leaveChatGroup(actorId, groupId));
  } catch (error) {
    return handleRouteError(error);
  }
}
