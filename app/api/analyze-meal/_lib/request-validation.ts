import { eq } from 'drizzle-orm';
import type { NextRequest, NextResponse } from 'next/server';
import {
  type GeminiProviderConfig,
  resolveGeminiProvider,
} from '@/lib/ai/provider/provider';
import { readJsonBody } from '@/lib/api/auth';
import { isPastDayKey, toLocalDayKey } from '@/lib/core/date/day-key';
import { Errors } from '@/lib/core/errors/catalog';
import { safeError } from '@/lib/core/errors/safe-error';
import { serializeError } from '@/lib/core/errors/serialize';
import {
  type MealMessageInput,
  mealMessageSchema,
} from '@/lib/core/validation/meal';
import { findCachedRows } from '@/lib/domain/barcode/cache';
import { barcodeNotCachedError } from '@/lib/domain/barcode/errors';
import { barcodeRefsOf } from '@/lib/domain/logging/relog/relog';
import {
  type LoggedAtStamp,
  stampLoggedAt,
} from '@/lib/domain/meals/logged-at';
import { assertDayHasStarted } from '@/lib/domain/meals/started-day';
import { getRequestUser } from '@/lib/infra/auth/session';
import { db } from '@/lib/infra/db/client';
import { userProfiles } from '@/lib/infra/db/schema';

export function createGuardRelease(
  release: (() => Promise<void> | void) | undefined
) {
  let releasePromise: Promise<void> | undefined;

  return () => {
    if (!release) return Promise.resolve();

    releasePromise ??= (async () => {
      try {
        await release();
      } catch (error) {
        console.error(
          '[analyze-meal] Failed to release the rate-limit lease:',
          safeError(error)
        );
      }
    })();

    return releasePromise;
  };
}

type GeminiConfigResult =
  | { ok: true; config: GeminiProviderConfig }
  | { ok: false; error: NextResponse };

export function resolveGeminiConfig(): GeminiConfigResult {
  try {
    return { ok: true, config: resolveGeminiProvider() };
  } catch (error) {
    console.error(
      '[analyze-meal] AI provider misconfigured:',
      safeError(error)
    );
    return { ok: false, error: serializeError(Errors.internal()) };
  }
}

/**
 * Refuse a submit carrying a scanned pick this server has never cached, BEFORE
 * the stream (and so before the provider spend) starts.
 *
 * `resolveComposerPicks` checks the same thing when it resolves the picks, but
 * that runs after the AI call has already been paid for — and mid-stream the
 * refusal can only be an SSE frame, not a status code. This one is the cheap
 * one: same `BARCODE_NOT_CACHED` envelope, no analysis, no charge.
 */
async function assertScannedPicksAreCached(
  refs: MealMessageInput['refs']
): Promise<void> {
  const barcodes = barcodeRefsOf(refs ?? []).map((ref) => ref.barcode);
  if (barcodes.length === 0) return;

  const cached = await findCachedRows(barcodes);
  if (barcodes.some((barcode) => !cached.has(barcode))) {
    throw barcodeNotCachedError();
  }
}

/**
 * Pre-stream validation: auth, input, and profile.
 * Returns structured JSON error responses before SSE starts.
 *
 * Auth verification and body parsing run in parallel to reduce latency by
 * ~50-100ms on each request (saves one sequential network round-trip).
 */
export async function validateRequest(request: NextRequest) {
  try {
    // When the user sent the meal: the clock a fresh log is stamped with.
    const requestedAt = new Date();
    // Parallelize auth and body parsing — independent operations. The body
    // read is byte-capped so an anonymous caller cannot make the server buffer
    // an arbitrarily large payload while the auth check is in flight, and the
    // auth verdict below is still checked first: a stranger only ever sees a
    // 401.
    const [authResult, bodyResult] = await Promise.allSettled([
      getRequestUser(),
      readJsonBody(request),
    ]);

    // A failed check (an outage) is rethrown as-is, not reported as a 401.
    if (authResult.status === 'rejected') {
      throw authResult.reason;
    }
    const user = authResult.value;
    if (!user) {
      throw Errors.notAuthenticated();
    }

    // Validate body parse: a malformed body is a 400, an oversized one the
    // reader's 413.
    if (bodyResult.status === 'rejected') {
      throw bodyResult.reason;
    }
    const body = bodyResult.value;

    // Fetch profile (requires user.id from auth above)
    const rows = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .limit(1);
    const profile = rows[0];
    if (!profile) {
      throw Errors.profileNotFound();
    }

    const parsed = mealMessageSchema.safeParse(body);
    if (!parsed.success) {
      throw Errors.validationFailed(
        parsed.error.issues[0]?.message ?? 'Invalid input'
      );
    }

    const { inheritLoggedAt, loggedDate, timezoneOffset } = parsed.data;
    assertDayHasStarted(
      inheritLoggedAt
        ? toLocalDayKey(new Date(inheritLoggedAt), timezoneOffset)
        : loggedDate,
      timezoneOffset,
      requestedAt
    );

    await assertScannedPicksAreCached(parsed.data.refs);

    return {
      data: {
        userId: user.id,
        message: parsed.data.message,
        locale: parsed.data.locale,
        // A refine inherits the original meal's instant so the corrected meal
        // keeps its timeline position/slot; a fresh log stamps from the day.
        // Called when the analysis is staged, not here: no day read before the
        // consent, billing and rate-limit checks, and a meal logged on that day
        // while this one is analyzed still ends up above it. The clock is the
        // request's, so a meal sent at 23:59 for today stays on today even when
        // the analysis ends after midnight. A refine keeps the original's
        // instant, so its flag is read from that instant's own day.
        resolveLoggedAt: (): Promise<LoggedAtStamp> => {
          const inherited = parsed.data.inheritLoggedAt;
          const offset = parsed.data.timezoneOffset;
          if (inherited) {
            const loggedAt = new Date(inherited);
            return Promise.resolve({
              loggedAt,
              isBackfilled: isPastDayKey(
                toLocalDayKey(loggedAt, offset),
                offset,
                requestedAt
              ),
            });
          }
          return stampLoggedAt(
            user.id,
            parsed.data.loggedDate,
            offset,
            requestedAt
          );
        },
        mode: parsed.data.mode ?? 'precise',
        cheatType: parsed.data.cheatType,
        clarifyAnswer: parsed.data.clarifyAnswer,
        cheatIntensity: parsed.data.cheatIntensity,
        attemptId: parsed.data.attemptId,
        // Combined relog picks (precise mode only). Resolved + merged after the
        // pipeline runs on `message` alone — never fed into the AI.
        refs: parsed.data.refs,
        // The user's own sentence, for `meals.raw_input`. See the schema.
        displayText: parsed.data.displayText,
        profile,
      },
    };
  } catch (error) {
    return { error: serializeError(error) };
  }
}
