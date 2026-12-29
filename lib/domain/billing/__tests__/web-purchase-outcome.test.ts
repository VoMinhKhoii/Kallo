import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Package } from '../web-purchases';

const sdk = vi.hoisted(() => {
  const ErrorCode = {
    UnknownError: 0,
    UserCancelledError: 1,
    StoreProblemError: 2,
    PurchaseInvalidError: 4,
    ProductAlreadyPurchasedError: 6,
    NetworkError: 10,
    InvalidCredentialsError: 11,
    UnexpectedBackendResponseError: 12,
    UnknownBackendError: 16,
    PaymentPendingError: 20,
  } as const;
  class PurchasesError extends Error {
    constructor(readonly errorCode: number) {
      super('purchase error');
    }
  }
  return { ErrorCode, PurchasesError, purchase: vi.fn() };
});

vi.mock('@revenuecat/purchases-js', () => ({
  ErrorCode: sdk.ErrorCode,
  PurchasesError: sdk.PurchasesError,
  Purchases: {
    configure: () => ({ purchase: sdk.purchase, changeUser: vi.fn() }),
  },
}));

let purchasePackage: typeof import('../web-purchases').purchasePackage;

beforeAll(async () => {
  ({ purchasePackage } = await import('../web-purchases'));
});

const PKG = { identifier: '$rc_annual' } as unknown as Package;

function billingConfig(body: Record<string, unknown>, ok = true) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok, json: async () => body }))
  );
}

const OPEN = {
  userId: 'user-a',
  purchasesEnabled: true,
  available: true,
  apiKey: 'rcb_test',
};

describe('purchasePackage outcome', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    sdk.purchase.mockReset();
  });

  it.each([
    ['NetworkError', sdk.ErrorCode.NetworkError],
    ['UnknownError', sdk.ErrorCode.UnknownError],
    ['UnknownBackendError', sdk.ErrorCode.UnknownBackendError],
    [
      'UnexpectedBackendResponseError',
      sdk.ErrorCode.UnexpectedBackendResponseError,
    ],
  ])('reports %s after checkout opened as unconfirmed', async (_name, code) => {
    billingConfig(OPEN);
    sdk.purchase.mockRejectedValue(new sdk.PurchasesError(code));
    await expect(purchasePackage('user-a', PKG)).resolves.toEqual({
      status: 'unconfirmed',
    });
  });

  it.each([
    ['UserCancelledError', sdk.ErrorCode.UserCancelledError, 'cancelled'],
    [
      'ProductAlreadyPurchasedError',
      sdk.ErrorCode.ProductAlreadyPurchasedError,
      'already_owned',
    ],
    [
      'PaymentPendingError',
      sdk.ErrorCode.PaymentPendingError,
      'payment_pending',
    ],
  ])('maps %s to its own outcome', async (_name, code, status) => {
    billingConfig(OPEN);
    sdk.purchase.mockRejectedValue(new sdk.PurchasesError(code));
    await expect(purchasePackage('user-a', PKG)).resolves.toEqual({ status });
  });

  it.each([
    ['StoreProblemError', sdk.ErrorCode.StoreProblemError],
    ['PurchaseInvalidError', sdk.ErrorCode.PurchaseInvalidError],
    ['InvalidCredentialsError', sdk.ErrorCode.InvalidCredentialsError],
  ])('throws a definite %s rejection', async (_name, code) => {
    billingConfig(OPEN);
    const rejection = new sdk.PurchasesError(code);
    sdk.purchase.mockRejectedValue(rejection);
    await expect(purchasePackage('user-a', PKG)).rejects.toBe(rejection);
  });

  it('throws, not unconfirmed, when the store never opened', async () => {
    billingConfig({ ...OPEN, available: false, apiKey: null });
    await expect(purchasePackage('user-a', PKG)).rejects.toThrow(
      'Web purchases are not configured.'
    );
    expect(sdk.purchase).not.toHaveBeenCalled();
  });

  it('throws, not unconfirmed, when the billing config read fails', async () => {
    billingConfig({}, false);
    await expect(purchasePackage('user-a', PKG)).rejects.toThrow();
    expect(sdk.purchase).not.toHaveBeenCalled();
  });
});
