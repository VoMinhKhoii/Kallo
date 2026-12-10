import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const loads = vi.hoisted(() => ({ s3: 0, presigner: 0 }));

vi.mock('@aws-sdk/client-s3', async (importOriginal) => {
  loads.s3 += 1;
  return importOriginal();
});

vi.mock('@aws-sdk/s3-request-presigner', async (importOriginal) => {
  loads.presigner += 1;
  return importOriginal();
});

beforeEach(() => {
  vi.stubEnv('R2_ACCOUNT_ID', '0123456789abcdef0123456789abcdef');
  vi.stubEnv('R2_ACCESS_KEY_ID', 'test-access-key');
  vi.stubEnv('R2_SECRET_ACCESS_KEY', 'test-secret');
  vi.stubEnv('R2_BUCKET_PREFIX', 'kallo-test');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('the S3 SDK', () => {
  it('stays unloaded until a storage call needs it', async () => {
    const storage = await import('@/lib/infra/storage/object-storage');

    storage.assertObjectStorageConfigured();
    storage.storageReadsAllowed();
    await storage.removeObjects('avatars', []);

    expect(loads).toEqual({ s3: 0, presigner: 0 });

    await storage.signedReadUrl('feedback-screenshots', 'u/a.png', 60);

    expect(loads).toEqual({ s3: 1, presigner: 1 });
  });
});
