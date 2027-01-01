import { type NextRequest, NextResponse } from 'next/server';
import {
  getChatGroup,
  renameChatGroup,
} from '@/lib/actions/chat-groups/details';
import { disbandChatGroup } from '@/lib/actions/chat-groups/disband';
import { readJsonBody, requireUserId } from '@/lib/api/auth';
import { renameChatGroupBodySchema } from '@/lib/api/contracts/social/chat-groups';
import { handleRouteError } from '@/lib/api/respond';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  try {
    const actorId = await requireUserId();
    const { groupId } = await params;
    const group = await getChatGroup(actorId, { groupId });
    return NextResponse.json({ group });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  try {
    const actorId = await requireUserId();
    const { groupId } = await params;
    const body = renameChatGroupBodySchema.parse(await readJsonBody(request));
    const result = await renameChatGroup(actorId, { groupId, name: body.name });
    return NextResponse.json(result);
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
    return NextResponse.json(await disbandChatGroup(actorId, groupId));
  } catch (error) {
    return handleRouteError(error);
  }
}
