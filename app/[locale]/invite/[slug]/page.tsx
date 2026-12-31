import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { io } from 'next/cache';
import { type ReactNode, Suspense } from 'react';
import { ConnectPanel } from '@/components/groups/invite/connect-panel';
import { InviteAuthCta } from '@/components/groups/invite/invite-auth-cta';
import { defaultLocale, isLocale } from '@/i18n/config';
import { Link } from '@/i18n/navigation';
import { getFriendshipStatus } from '@/lib/actions/groups/friendship';
import {
  getMyPublicProfile,
  getProfileBySlug,
} from '@/lib/actions/groups/profile';
import type { PublicProfile } from '@/lib/actions/groups/types';
import { googleWebClientId } from '@/lib/infra/auth/google-client-id';
import { turnstileSiteKey } from '@/lib/infra/security/turnstile';
import { createClient } from '@/lib/infra/supabase/server';
import { openGraphLocale, SHARED_OPEN_GRAPH } from '@/lib/seo/open-graph';

/** Centered cream card shared by every invite state. */
function Shell({
  profile,
  title,
  body,
  children,
}: {
  profile?: Pick<PublicProfile, 'displayName' | 'handle'>;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  const label = profile ? profile.displayName?.trim() || profile.handle : null;
  return (
    <main className="flex min-h-dvh items-center justify-center bg-kallo-surface px-5 py-12">
      <div className="flex w-full max-w-sm flex-col items-center gap-5 text-center">
        {label ? (
          <span className="flex size-16 items-center justify-center rounded-full bg-gradient-to-br from-kallo-accent/40 to-kallo-border/50 ring-1 ring-kallo-accent/25">
            <span className="font-bold font-sans-display text-2xl text-kallo-text">
              {label.charAt(0).toUpperCase()}
            </span>
          </span>
        ) : null}
        <div className="space-y-2">
          <h1 className="font-normal font-serif text-2xl text-kallo-text tracking-tight">
            {title}
          </h1>
          <p className="font-sans-display text-kallo-text-muted text-sm leading-relaxed">
            {body}
          </p>
        </div>
        {children}
      </div>
    </main>
  );
}

interface InvitePageProps {
  params: Promise<{ locale: string; slug: string }>;
}

/**
 * Out of search, though crawlable: an invite link gets pasted into public
 * posts, and each one would otherwise be an indexable page carrying a member's
 * display name. A robots.txt block would not do it — Google can still list a
 * blocked URL it finds linked, it just cannot read the noindex that says not to.
 */
export async function generateMetadata(): Promise<Metadata> {
  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations('groups.connect'),
  ]);
  const title = t('previewTitle');
  const description = t('previewDescription');
  return {
    title: { absolute: title },
    description,
    robots: { index: false, follow: false },
    openGraph: {
      ...SHARED_OPEN_GRAPH,
      title,
      description,
      locale: openGraphLocale(isLocale(locale) ? locale : defaultLocale),
    },
  };
}

/**
 * Every state of this page depends on the slug and on who is signed in, so it
 * all streams behind one boundary; the static shell is an empty card. The
 * invite is a link opened from outside the app, so there is no in-app
 * navigation into it to make instant beyond that shell.
 */
export default function InvitePage({ params }: InvitePageProps) {
  return (
    <Suspense fallback={<InviteSkeleton />}>
      <InviteContent params={params} />
    </Suspense>
  );
}

function InviteSkeleton() {
  return (
    <main
      className="flex min-h-dvh items-center justify-center bg-kallo-surface px-5 py-12"
      aria-busy="true"
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-5 motion-safe:animate-pulse">
        <span className="size-16 rounded-full bg-kallo-track" />
        <span className="h-6 w-48 rounded-md bg-kallo-track" />
        <span className="h-4 w-64 rounded-md bg-kallo-track" />
      </div>
    </main>
  );
}

async function InviteContent({ params }: InvitePageProps) {
  const { locale, slug } = await params;
  const t = await getTranslations('groups.connect');

  await io();
  const inviter = await getProfileBySlug(slug);
  if (!inviter) {
    return <Shell title={t('invalidTitle')} body={t('invalidBody')} />;
  }
  const name = inviter.displayName?.trim() || inviter.handle;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Signed out: keep auth ON this page — the dialog opens over the inviter's
  // card and `next` round-trips back here (now signed in → Connect). No more
  // teleport to the marketing page that erased the friend at commitment.
  if (!user) {
    const invitePath = `/${locale}/invite/${inviter.handle}`;
    return (
      <Shell
        profile={inviter}
        title={t('signedOutTitle', { name })}
        body={t('signedOutBody')}
      >
        <InviteAuthCta
          next={invitePath}
          googleClientId={googleWebClientId()}
          turnstileSiteKey={turnstileSiteKey()}
        />
      </Shell>
    );
  }

  // Your own link.
  if (user.id === inviter.userId) {
    return (
      <Shell title={t('selfTitle')} body={t('selfBody')}>
        <CircleLink label={t('goToCircle')} />
      </Shell>
    );
  }

  const status = await getFriendshipStatus(user.id, inviter.userId);
  if (status === 'accepted') {
    return (
      <Shell
        profile={inviter}
        title={t('alreadyTitle', { name })}
        body={t('alreadyBody')}
      >
        <CircleLink label={t('goToCircle')} />
      </Shell>
    );
  }
  if (status === 'blocked') {
    // Omit a block reason for this session. The inviter's public signed-out
    // preview still resolves, so comparing sessions can distinguish this state.
    return <Shell title={t('invalidTitle')} body={t('invalidBody')} />;
  }

  // Connect: the recipient taps Accept, and the whole panel resolves in place
  // (their disc slides in beside the inviter's, the title crossfades to "You're
  // connected") rather than teleporting to an empty /groups.
  const myProfile = await getMyPublicProfile(user.id);
  const youLabel =
    myProfile?.displayName?.trim() || myProfile?.handle || t('you');

  return (
    <ConnectPanel
      slug={inviter.handle}
      inviterLabel={name}
      youLabel={youLabel}
    />
  );
}

function CircleLink({ label }: { label: string }) {
  return (
    <Link
      href="/circle"
      className="inline-flex items-center justify-center rounded-xl border border-kallo-border/60 bg-card px-6 py-3 font-medium font-sans-display text-[15px] text-kallo-text transition-colors hover:border-kallo-accent/50"
    >
      {label}
    </Link>
  );
}
