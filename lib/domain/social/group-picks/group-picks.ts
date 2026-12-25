import type { CircleMember } from '@/lib/actions/groups/types';
import { ApiError } from '@/lib/core/errors/client';

export type PickRejection =
  | { kind: 'limit'; picks: readonly string[]; memberId?: string }
  | { kind: 'failed'; picks: readonly string[] };

export function eligiblePicks(
  selected: ReadonlySet<string>,
  eligible: readonly CircleMember[]
): string[] {
  const ids = new Set(eligible.map((member) => member.profile.userId));
  return [...selected].filter((id) => ids.has(id)).sort();
}

export function samePicks(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const sortedB = [...b].sort();
  return [...a].sort().every((id, index) => id === sortedB[index]);
}

export function rejectionFor(
  error: unknown,
  picks: readonly string[]
): PickRejection {
  if (error instanceof ApiError && error.code === 'CIRCLE_LIMIT_REACHED') {
    return { kind: 'limit', picks: [...picks], memberId: error.memberId };
  }
  return { kind: 'failed', picks: [...picks] };
}

export function limitedMember(
  rejection: PickRejection,
  members: readonly CircleMember[]
): CircleMember | undefined {
  if (rejection.kind !== 'limit' || rejection.memberId === undefined) {
    return undefined;
  }
  const { memberId } = rejection;
  if (!rejection.picks.includes(memberId)) return undefined;
  return members.find((member) => member.profile.userId === memberId);
}
