// ---------------------------------------------------------------------------
// Push — sender resolution
// ---------------------------------------------------------------------------
// The whole pipeline is optional infrastructure: a dev machine, CI and every
// test run have no APNs signing key or Firebase project, and none of them
// should have to fake one. With neither configured the pipeline still runs end
// to end — it loads tokens, builds copy, and hands the batch to a sender that
// drops it — so the only thing config buys is the last hop.
//
// Resolved per call rather than memoized: the transports hold no per-instance
// state (their token and session caches are module-level), and the send path
// runs once per notification, not once per request.

import 'server-only';
import { safeError } from '@/lib/core/errors/safe-error';
import { createApnsSender } from './apns';
import { createFcmSender } from './fcm';
import {
  PUSH_PLATFORMS,
  type PushPlatform,
  type PushSender,
  type RoutedPushSender,
} from './types';

type Transports = Partial<Record<PushPlatform, PushSender>>;

/** Misconfiguration is a deploy-time fact, not a per-send one: one line in the
 *  log, then silence, instead of a stack trace per notification. */
let reportedBadConfig = false;

/**
 * Never throws. A malformed `APNS_KEY_P8` turns iOS off exactly as an unset
 * one does — callers run inside `after()` on a request that already
 * succeeded, and a parse error there would surface as an unhandled rejection
 * rather than as a missing push.
 */
function apnsTransport(): PushSender | undefined {
  const keyP8 = process.env.APNS_KEY_P8;
  const keyId = process.env.APNS_KEY_ID;
  const teamId = process.env.APNS_TEAM_ID;
  const bundleId = process.env.APNS_BUNDLE_ID;
  if (!(keyP8 && keyId && teamId && bundleId)) return undefined;
  try {
    return createApnsSender({
      keyP8,
      keyId,
      teamId,
      bundleId,
      production: process.env.APNS_PRODUCTION === 'true',
    });
  } catch (error) {
    if (!reportedBadConfig) {
      reportedBadConfig = true;
      console.error('APNS_KEY_P8 is not a usable PKCS#8 EC key', error);
    }
    return undefined;
  }
}

function fcmTransport(): PushSender | undefined {
  const projectId = process.env.FCM_PROJECT_ID;
  return projectId ? createFcmSender({ projectId }) : undefined;
}

function routeByPlatform(transports: Transports): RoutedPushSender {
  const routes = PUSH_PLATFORMS.flatMap((platform) => {
    const transport = transports[platform];
    return transport ? [{ platform, transport }] : [];
  });
  return {
    platforms: routes.map((route) => route.platform),
    async send(messages) {
      const results = await Promise.all(
        routes.map(async ({ platform, transport }) => {
          try {
            return await transport.send(
              messages.filter((message) => message.platform === platform)
            );
          } catch (error) {
            console.error(`${platform} push failed`, safeError(error));
            return [];
          }
        })
      );
      return results.flat();
    },
  };
}

export function getPushSender(): RoutedPushSender {
  return routeByPlatform({ ios: apnsTransport(), android: fcmTransport() });
}
