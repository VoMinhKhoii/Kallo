'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PublicProfile } from '@/lib/actions/groups/types';
import {
  fetchMyProfile,
  removeMyAvatar,
  renameMyProfile,
  saveMyProfile,
  uploadMyAvatar,
} from '@/lib/domain/social/circle-client';
import { friendsKeys, profileKeys } from '@/lib/domain/social/query-keys';

export function useMyProfile(userId?: string) {
  return useQuery<PublicProfile>({
    queryKey: userId ? [...profileKeys.mine, userId] : profileKeys.mine,
    queryFn: fetchMyProfile,
  });
}

function useInvalidateIdentity() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: profileKeys.mine });
    queryClient.invalidateQueries({ queryKey: friendsKeys.all });
  };
}

export function useSaveProfile() {
  const onSuccess = useInvalidateIdentity();
  return useMutation({
    mutationFn: (input: { handle: string; displayName?: string | null }) =>
      saveMyProfile(input),
    onSuccess,
  });
}

export function useRenameProfile() {
  const onSuccess = useInvalidateIdentity();
  return useMutation({
    mutationFn: (displayName: string) => renameMyProfile(displayName),
    onSuccess,
  });
}

export function useUploadAvatar() {
  const onSuccess = useInvalidateIdentity();
  return useMutation({
    mutationFn: (file: File) => uploadMyAvatar(file),
    onSuccess,
  });
}

export function useRemoveAvatar() {
  const onSuccess = useInvalidateIdentity();
  return useMutation({
    mutationFn: () => removeMyAvatar(),
    onSuccess,
  });
}
