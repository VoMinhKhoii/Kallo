import type { NextRequest } from 'next/server';
import { skipDayAction } from '@/lib/actions/meals/day/skip-day';
import { skipDaySchema } from '@/lib/api/contracts/meals';
import { handleRouteError } from '@/lib/api/respond';
import { requireAuthAndProfile } from '@/lib/infra/auth/session';
import { readBoundedJson } from '@/lib/infra/http/bounded-body';

const MAX_BODY_BYTES = 1024;

export async function POST(req: NextRequest) {
  try {
    await requireAuthAndProfile();

    const body = skipDaySchema.parse(
      await readBoundedJson(req, MAX_BODY_BYTES)
    );
    return Response.json(await skipDayAction(body));
  } catch (error) {
    return handleRouteError(error);
  }
}
