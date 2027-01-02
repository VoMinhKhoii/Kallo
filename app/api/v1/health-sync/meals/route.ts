import type { NextRequest } from 'next/server';
import { healthMealsQuerySchema } from '@/lib/api/contracts/health-sync/health-sync';
import { handleRouteError } from '@/lib/api/respond';
import { loadHealthMeals } from '@/lib/domain/health-sync/meals';
import { requireAuthAndProfile } from '@/lib/infra/auth/session';

export async function GET(req: NextRequest) {
  try {
    const { user } = await requireAuthAndProfile();
    const { from, to } = healthMealsQuerySchema.parse({
      from: req.nextUrl.searchParams.get('from'),
      to: req.nextUrl.searchParams.get('to'),
    });
    const meals = await loadHealthMeals(user.id, {
      from: new Date(from),
      to: new Date(to),
    });
    return Response.json({ meals });
  } catch (error) {
    return handleRouteError(error);
  }
}
