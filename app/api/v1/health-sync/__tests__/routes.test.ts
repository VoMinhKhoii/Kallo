import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const domain = vi.hoisted(() => ({
  session: vi.fn(),
  loadHealthMeals: vi.fn(),
  loadTypedWeights: vi.fn(),
  importWeights: vi.fn(),
  removeImportedWeights: vi.fn(),
  recordSteps: vi.fn(),
}));

vi.mock('@/lib/infra/auth/session', () => ({
  requireAuthAndProfile: domain.session,
}));
vi.mock('@/lib/domain/health-sync/meals', () => ({
  loadHealthMeals: domain.loadHealthMeals,
}));
vi.mock('@/lib/domain/health-sync/weights', () => ({
  loadTypedWeights: domain.loadTypedWeights,
  importWeights: domain.importWeights,
  removeImportedWeights: domain.removeImportedWeights,
}));
vi.mock('@/lib/domain/health-sync/steps', () => ({
  recordSteps: domain.recordSteps,
}));

import * as meals from '@/app/api/v1/health-sync/meals/route';
import * as steps from '@/app/api/v1/health-sync/steps/route';
import * as weights from '@/app/api/v1/health-sync/weights/route';

const typedAt = new Date('2026-06-15T03:00:00Z');
const person = { userId: 'user-1', typedAt };

const request = (path: string, method = 'GET', body?: unknown) =>
  new NextRequest(`http://localhost/api/v1/health-sync/${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

beforeEach(() => {
  vi.clearAllMocks();
  domain.session.mockResolvedValue({
    user: { id: person.userId },
    profile: { weightTypedAt: typedAt },
  });
});

describe('health sync routes, with what the app sends', () => {
  it('lists the meals of a month in the phone’s own clock', async () => {
    domain.loadHealthMeals.mockResolvedValue([{ id: 'm1' }]);
    const response = await meals.GET(
      request('meals?from=2026-12-03T17:00:00.000Z&to=2027-01-02T17:00:00.000Z')
    );
    expect(await response.json()).toEqual({ meals: [{ id: 'm1' }] });
    expect(domain.loadHealthMeals).toHaveBeenCalledWith(person.userId, {
      from: new Date('2026-12-03T17:00:00Z'),
      to: new Date('2027-01-02T17:00:00Z'),
    });
  });

  it('lists typed weights, for one day too', async () => {
    domain.loadTypedWeights.mockResolvedValue([]);
    const response = await weights.GET(
      request('weights?from=2027-01-02&to=2027-01-02')
    );
    expect(await response.json()).toEqual({ weights: [] });
  });

  it('saves and removes readings for the signed-in person', async () => {
    domain.importWeights.mockResolvedValue(1);
    domain.removeImportedWeights.mockResolvedValue(2);
    const reading = {
      loggedDate: '2027-01-01',
      weightKg: 71.239,
      healthReadingId: 'E621E1F8-C36C-495A-93FC-0C247A3E6E5F',
      measuredAt: '2027-01-01T14:00:00.123Z',
    };

    const saved = await weights.POST(
      request('weights', 'POST', { readings: [reading] })
    );
    expect(await saved.json()).toEqual({ changed: 1 });
    expect(domain.importWeights).toHaveBeenCalledWith(person, [reading]);

    const removed = await weights.DELETE(
      request('weights', 'DELETE', { healthReadingIds: ['a', 'b'] })
    );
    expect(await removed.json()).toEqual({ changed: 2 });
    expect(domain.removeImportedWeights).toHaveBeenCalledWith(person, [
      'a',
      'b',
    ]);
  });

  it('records steps', async () => {
    const days = [{ date: '2027-01-02', steps: 640 }];
    const response = await steps.POST(request('steps', 'POST', { days }));
    expect(response.status).toBe(200);
    expect(domain.recordSteps).toHaveBeenCalledWith(person.userId, days);
  });

  it('answers 400 to a window it cannot read, and touches nothing', async () => {
    const response = await meals.GET(request('meals?from=today'));
    expect(response.status).toBe(400);
    expect(domain.loadHealthMeals).not.toHaveBeenCalled();
  });
});
