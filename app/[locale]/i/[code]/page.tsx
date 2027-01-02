import type { Metadata } from 'next';
import { invitationMetadata } from '@/components/groups/links/invitation/invitation-metadata';
import { InvitationPage } from '@/components/groups/links/invitation/invitation-page';
import { inviteCodeSchema } from '@/lib/api/contracts/social/invites';

interface ShortInviteProps {
  params: Promise<{ locale: string; code: string }>;
}

async function readInvite(params: ShortInviteProps['params']) {
  const { code } = await params;
  const ref = inviteCodeSchema.safeParse(code).data ?? null;
  return { ref, path: `/i/${ref ?? code}` };
}

export async function generateMetadata({
  params,
}: ShortInviteProps): Promise<Metadata> {
  const { ref, path } = await readInvite(params);
  return invitationMetadata(ref, path);
}

export default function ShortInvitePage({ params }: ShortInviteProps) {
  return <InvitationPage invite={readInvite(params)} />;
}
