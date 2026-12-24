import type { NextRequest } from 'next/server';
import { overviewQuerySchema } from '@/lib/api/contracts/nutrition';
import { parseTzParam } from '@/lib/api/query';
import { handleRouteError } from '@/lib/api/respond';
import { getNutritionOverview } from '@/lib/domain/nutrition/actions/overview/get-overview';

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const rawTz = searchParams.get('tz');
    const rawWeekStart = searchParams.get('weekStart');
    const { range, tz, days, weekStart } = overviewQuerySchema.parse({
      range: searchParams.get('range'),
      tz: parseTzParam(rawTz),
      days: searchParams.get('days') ?? undefined,
      weekStart: rawWeekStart === null ? undefined : Number(rawWeekStart),
    });
    const result = await getNutritionOverview({
      range,
      timezoneOffset: tz,
      days,
      weekStart,
    });
    return Response.json(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
