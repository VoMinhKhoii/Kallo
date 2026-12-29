export function hasCircleOptIn(profile: {
  autoShareToCircle: boolean;
  autoShareUpdatedAt: Date | null;
}): boolean {
  return profile.autoShareToCircle && profile.autoShareUpdatedAt != null;
}
