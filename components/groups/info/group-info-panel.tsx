'use client';

import { ChevronDown, Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { toast } from 'sonner';
import { DisbandGroupButton } from '@/components/groups/info/disband-group-button';
import { GroupAddPeople } from '@/components/groups/info/group-add-people';
import { GroupLeaveButton } from '@/components/groups/info/group-leave-button';
import { GroupMembersList } from '@/components/groups/info/group-members-list';
import { OwnerGroupLink } from '@/components/groups/links/owner-group-link';
import { useRenameGroup } from '@/hooks/social/circle/use-chat-groups';
import type { ChatGroupDetail } from '@/lib/actions/chat-groups/types';
import { cn } from '@/lib/core/ui/cn';

/** Messenger-style collapsible section: bold heading row with a chevron that
 * flips as it opens. Sections default open unless their task is secondary. */
function Section({
  title,
  children,
  defaultOpen = true,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="flex w-full items-center justify-between rounded-lg px-1.5 py-2 text-left transition-colors hover:bg-kallo-ink/[0.03]"
      >
        <span className="font-sans-display font-semibold text-detail text-kallo-text">
          {title}
        </span>
        <ChevronDown
          className={cn(
            'size-icon-inline text-kallo-text-muted transition-transform',
            open && 'rotate-180'
          )}
        />
      </button>
      {open && <div className="pt-1 pb-2">{children}</div>}
    </div>
  );
}

export function GroupInfoPanel({ group }: { group: ChatGroupDetail }) {
  const t = useTranslations('groups.info');
  const link = useTranslations('groups.groupLink');
  const rename = useRenameGroup(group.id);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const isOwner = group.myRole === 'owner';
  const canDelete = isOwner && group.kind === 'group';
  const alone = canDelete && group.members.length === 1;
  const name = group.name ?? '';

  const saveRename = () => {
    const next = draft.trim();
    if (!next || rename.isPending) return;
    rename.mutate(next, {
      onSuccess: () => setEditing(false),
      onError: () => toast.error(t('renameError')),
    });
  };

  return (
    <div className="flex flex-col gap-1 p-4">
      {/* Identity block — centered, like tapping a group's name in Messenger. */}
      <div className="mb-3 flex flex-col items-center gap-1.5 pt-1">
        {editing ? (
          <form
            className="flex w-full items-center justify-center gap-2 px-2"
            onSubmit={(event) => {
              event.preventDefault();
              saveRename();
            }}
          >
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={60}
              // eslint-disable-next-line jsx-a11y/no-autofocus -- entering rename mode is an explicit click
              autoFocus
              className="min-w-0 flex-1 border-kallo-border border-b bg-transparent pb-0.5 text-center font-bold font-sans-display text-base text-kallo-text focus:border-kallo-text focus:outline-none"
            />
            <button
              type="submit"
              disabled={draft.trim().length === 0 || rename.isPending}
              className="shrink-0 font-medium font-sans-display text-xs leading-normal text-kallo-text disabled:opacity-50"
            >
              {t('renameSave')}
            </button>
          </form>
        ) : (
          <span className="flex max-w-full items-center gap-1.5 px-2">
            <span className="truncate font-bold font-sans-display text-base text-kallo-text">
              {name}
            </span>
            {isOwner && (
              <button
                type="button"
                aria-label={t('renameLabel')}
                onClick={() => {
                  setDraft(name);
                  setEditing(true);
                }}
                className="flex size-6 shrink-0 items-center justify-center rounded-md text-kallo-text-muted transition-colors hover:bg-kallo-ink/[0.05] hover:text-kallo-text"
              >
                <Pencil className="size-icon-small" />
              </button>
            )}
          </span>
        )}
        <span className="font-sans-display text-xs leading-normal text-kallo-text-muted">
          {t('memberCount', { count: group.members.length })}
        </span>
      </div>
      {canDelete && (
        <Section title={link('manage')} defaultOpen={false}>
          <OwnerGroupLink key={group.id} groupId={group.id} groupName={name} />
        </Section>
      )}

      <Section title={t('addPeople')} defaultOpen={false}>
        <GroupAddPeople key={group.id} group={group} />
      </Section>

      <Section title={t('membersHeading')}>
        <GroupMembersList group={group} />
      </Section>

      <div className="border-kallo-border border-t pt-2">
        {!alone && <GroupLeaveButton group={group} />}
        {canDelete && <DisbandGroupButton key={group.id} group={group} />}
      </div>
    </div>
  );
}
