import type { Metadata } from 'next';
import { invitationMetadata } from '@/components/groups/links/invitation/invitation-metadata';
import { InvitationPage } from '@/components/groups/links/invitation/invitation-page';
import { handleSchema } from '@/lib/core/validation/social';

interface HandleInviteProps {
  params: Promise<{ locale: string; slug: string }>;
}

async function readInvite(params: HandleInviteProps['params']) {
  const { slug } = await params;
  const ref = handleSchema.safeParse(slug).data ?? null;
  return { ref, path: `/invite/${ref ?? encodeURIComponent(slug)}` };
}

export async function generateMetadata({
  params,
}: HandleInviteProps): Promise<Metadata> {
  const { ref, path } = await readInvite(params);
  return invitationMetadata(ref, path);
}

export default function HandleInvitePage({ params }: HandleInviteProps) {
  return <InvitationPage invite={readInvite(params)} />;
}
