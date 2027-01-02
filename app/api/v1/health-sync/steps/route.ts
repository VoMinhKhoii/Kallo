import type { NextRequest } from 'next/server';
import { readJsonBody } from '@/lib/api/auth';
import { recordStepsSchema } from '@/lib/api/contracts/health-sync/health-sync';
import { handleRouteError } from '@/lib/api/respond';
import { recordSteps } from '@/lib/domain/health-sync/steps';
import { requireAuthAndProfile } from '@/lib/infra/auth/session';

export async function POST(req: NextRequest) {
  try {
    const { user } = await requireAuthAndProfile();
    const { days } = recordStepsSchema.parse(await readJsonBody(req));
    await recordSteps(user.id, days);
    return Response.json({ success: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
