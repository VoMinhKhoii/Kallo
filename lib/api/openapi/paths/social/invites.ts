import {
  invitationSchema,
  inviteLinkSchema,
} from '@/lib/api/contracts/social/invites';
import {
  authed,
  fromZod,
  open,
  type PathItem,
  pathParam,
} from '@/lib/api/openapi/components';

const TAGS = ['Circle'];

const inviteRef = pathParam(
  'ref',
  'The code from a `kallo.fit/i/<code>` link, or the username from an older `/invite/<username>` link.'
);

export const INVITE_PATHS: Record<string, PathItem> = {
  '/api/v1/invites': {
    get: authed({
      operationId: 'getFriendLink',
      summary: 'Your friend link',
      description:
        'Returns your active friend link and creates one when there is none. A link lasts seven days and works for any number of people.',
      tags: TAGS,
      ok: fromZod(inviteLinkSchema),
    }),
  },
  '/api/v1/invites/{ref}': {
    get: open({
      operationId: 'getInvitation',
      summary: 'Open a friend or group invitation',
      description:
        'Says who sent the invitation, which group it is for and where you stand. Callable signed out. Expired, disabled, unknown and blocked links all return the same 404. Only a member receives the group id.',
      tags: ['Public', 'Circle'],
      parameters: [inviteRef],
      ok: fromZod(invitationSchema),
    }),
  },
  '/api/v1/invites/{ref}/accept': {
    post: authed({
      operationId: 'acceptInvitation',
      summary: 'Accept a friend or group invitation',
      description:
        'Connects you with the sender, or adds you to the group at once. Meals shared before you joined stay hidden. Your own plan limit returns 402. A full group, or a sender who cannot add more friends, returns 409.',
      tags: TAGS,
      parameters: [inviteRef],
      ok: fromZod(invitationSchema),
    }),
  },
  '/api/og/invite/{ref}': {
    get: open({
      operationId: 'getInvitationImage',
      summary: 'Preview image of an invitation',
      description:
        'The 1200×630 PNG chat apps show for an invitation link. Redirects to the site’s default image when the link is not active.',
      tags: ['Public', 'Circle'],
      parameters: [inviteRef],
      ok: { type: 'string', format: 'binary', contentMediaType: 'image/png' },
      okMedia: 'image/png',
      okDescription: 'The rendered card.',
    }),
  },
};
