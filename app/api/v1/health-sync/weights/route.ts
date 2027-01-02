import type { NextRequest } from 'next/server';
import { readJsonBody } from '@/lib/api/auth';
import {
  healthWeightsQuerySchema,
  importWeightsSchema,
  removeWeightsSchema,
} from '@/lib/api/contracts/health-sync/health-sync';
import { handleRouteError } from '@/lib/api/respond';
import {
  importWeights,
  loadTypedWeights,
  removeImportedWeights,
} from '@/lib/domain/health-sync/weights';
import { weighedPerson } from '@/lib/domain/weight/current-weight';
import { requireAuthAndProfile } from '@/lib/infra/auth/session';

export async function GET(req: NextRequest) {
  try {
    const { user } = await requireAuthAndProfile();
    const range = healthWeightsQuerySchema.parse({
      from: req.nextUrl.searchParams.get('from'),
      to: req.nextUrl.searchParams.get('to'),
    });
    return Response.json({ weights: await loadTypedWeights(user.id, range) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, profile } = await requireAuthAndProfile();
    const { readings } = importWeightsSchema.parse(await readJsonBody(req));
    const changed = await importWeights(
      weighedPerson(user.id, profile),
      readings
    );
    return Response.json({ changed });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { user, profile } = await requireAuthAndProfile();
    const { healthReadingIds } = removeWeightsSchema.parse(
      await readJsonBody(req)
    );
    const changed = await removeImportedWeights(
      weighedPerson(user.id, profile),
      healthReadingIds
    );
    return Response.json({ changed });
  } catch (error) {
    return handleRouteError(error);
  }
}
