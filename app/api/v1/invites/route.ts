import { NextResponse } from 'next/server';
import { readFriendLink } from '@/lib/actions/invites/links';
import { requireUserId } from '@/lib/api/auth';
import { handleRouteError } from '@/lib/api/respond';

export async function GET() {
  try {
    const actorId = await requireUserId();
    return NextResponse.json(await readFriendLink(actorId), {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
