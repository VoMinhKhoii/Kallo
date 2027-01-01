import { type NextRequest, NextResponse } from 'next/server';
import { renameMyProfile } from '@/lib/actions/groups/profile';
import { readJsonBody, requireUserId } from '@/lib/api/auth';
import { handleRouteError } from '@/lib/api/respond';
import { renameProfileSchema } from '@/lib/core/validation/social';

export async function POST(request: NextRequest) {
  try {
    const actorId = await requireUserId();
    const body = renameProfileSchema.parse(await readJsonBody(request));
    const profile = await renameMyProfile(actorId, body.displayName);
    return NextResponse.json({ profile });
  } catch (error) {
    return handleRouteError(error);
  }
}
