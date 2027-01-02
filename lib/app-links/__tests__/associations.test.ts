import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  androidAssetLinks,
  APP_DESTINATION_PATHS,
  appleAppSiteAssociation,
  INVITE_PATH_PREFIXES,
  SHORT_INVITE_PREFIX,
} from '@/lib/app-links/associations';

describe('appleAppSiteAssociation', () => {
  it('claims only invites with slugs and the six exact email destinations', () => {
    expect(appleAppSiteAssociation.applinks.details).toEqual([
      {
        appIDs: ['ZNG57U88R5.com.khoivo.nham'],
        components: [
          { '/': '/en/invite/?*' },
          { '/': '/vi/invite/?*' },
          { '/': '/invite/?*' },
          { '/': '/en/logging' },
          { '/': '/vi/logging' },
          { '/': '/en/dashboard' },
          { '/': '/vi/dashboard' },
          { '/': '/en/circle' },
          { '/': '/vi/circle' },
        ],
      },
    ]);
  });
});

describe('short invite links', () => {
  it('stay with the browser on iPhone until old App Store builds are gone', () => {
    const claimed = JSON.stringify(appleAppSiteAssociation);
    expect(claimed).not.toContain(`"${SHORT_INVITE_PREFIX}`);
  });
});

describe('androidAssetLinks', () => {
  it('lets the Play app, signed by Play or by our upload key, handle links', () => {
    expect(androidAssetLinks).toHaveLength(1);
    const [statement] = androidAssetLinks;
    expect(statement.relation).toEqual([
      'delegate_permission/common.handle_all_urls',
    ]);
    expect(statement.target.namespace).toBe('android_app');
    expect(statement.target.package_name).toBe('fit.kallo.app');
    const fingerprints = statement.target.sha256_cert_fingerprints;
    expect(fingerprints).toHaveLength(2);
    for (const fingerprint of fingerprints) {
      // 32 bytes as colon-separated uppercase hex, the only form Android reads.
      expect(fingerprint).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
    }
  });
});

describe('Android App Links', () => {
  it('verifies exact app destinations and keeps prefixes exclusive to invites', () => {
    const manifest = readFileSync(
      join(
        process.cwd(),
        'apps/mobile-flutter/android/app/src/main/AndroidManifest.xml'
      ),
      'utf8'
    );
    const filter = manifest.match(
      /<intent-filter android:autoVerify="true">([\s\S]*?)<\/intent-filter>/
    )?.[1];
    expect(filter).toContain('android:scheme="https" android:host="kallo.fit"');
    expect(filter?.match(/android:path\w*="[^"]+"/g)?.sort()).toEqual(
      [
        ...[...INVITE_PATH_PREFIXES, SHORT_INVITE_PREFIX].map(
          (path) => `android:pathPrefix="${path}"`
        ),
        ...APP_DESTINATION_PATHS.map((path) => `android:path="${path}"`),
      ].sort()
    );
  });
});
