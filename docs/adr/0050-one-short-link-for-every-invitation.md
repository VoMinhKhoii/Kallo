# 0050. One short link for every invitation

Status: Accepted (2027-01-02)
Code: `lib/actions/invites/` (`resolveInvite`, `acceptInvitation`, `readFriendLink`, `manageGroupLink`), `proxy.ts` (`serveShortInvite`), `lib/app-links/open-app.ts` (`openAppUrl`), `apps/mobile-flutter/lib/features/circle/logic/circle_deep_links.dart` (`inviteRefFrom`)

## Context

People paste invitations into Messenger, Zalo, iMessage and WhatsApp. The friend link was `/<locale>/invite/<username>`, which never expired and could be guessed. The group link was a UUID that led to an approval queue. The owner ruled on 2027-01-02 that opening either link and tapping once is enough, with no approval.

## Decision

Both links are `kallo.fit/i/<code>`.

- **The code** is ten characters from `23456789bcdfghjkmnpqrstvwxyz`. It has no look-alikes (0/o, 1/i/l) and no vowels, so it never spells a word. Input is lowercased, so a retyped capital still works.
- **Why it cannot be guessed:** 28^10 is about 3 × 10^14 codes, or 48 bits, and each lives seven days. With 10,000 links live, 1,000 guesses a second for a whole week would have a 2% chance of finding any one of them. The API also allows one address 30 lookups a minute. The web page has no such limit, so the length of the code is what protects it.
- **A new username cannot look like a code.** An unknown code falls back to the username lookup, which older links need. Without this rule, someone could take the code of a dead link as their username and be offered as a friend to everyone who still opens it. `upsertPublicProfile` refuses it. Anyone who already has such a username keeps it.
- **The address stays short.** `proxy.ts` rewrites `/i/<code>` to the visitor's locale and does not redirect, so copying it from the address bar still gives the short link.
- **The page speaks the visitor's language. The preview speaks the sender's**, from `user_profiles.preferred_locale`. Chat apps fetch a preview once, usually without `Accept-Language`, and show that copy to everyone.
- **Every non-browser gets the tags in `<head>`.** Next streams metadata into the body for user agents it does not know, and Zalo does not document its crawler. A request without `Sec-Fetch-Mode` gets `facebookexternalhit` appended to its user agent, which Next answers with blocking metadata.
- **The preview picture is the site's own image**, the same for every link (owner, 2027-01-02). The message and the preview title already name the person or the group, and a picture that repeated the name said it a third time.
- **The device comes from the user agent on the server.** Every guess leaves the web path open. iPhone leads with the app and turns into the App Store button 1.5 seconds after a try that led nowhere. Android leads with the web, since there is no public Play listing, and its app link carries this page as the fallback. An iPad reads as a computer.
- **Group links use `nham://i/<code>` on iPhone; friend links use `nham://invite/<code>`.** App 1.0.8 already opens `nham://invite/…`, and the older preview and accept routes resolve codes, so friend links open in it today. It ignores `nham://i/…`, which leaves the web page in place instead of a wrong "not valid" screen.
- **Removing a member deletes the group's link**, because the link alone lets anyone in.

## Release order

An Apple association applies to every installed build. App Store builds up to 1.0.8 would claim `/i/` and then do nothing with it, with no web page left to fall back on.

1. Deploy the web and the migration. iPhones open the page in the browser. Android builds with the new manifest open the app directly.
2. Release the app build that contains `inviteRefFrom`. The page's app button now works for groups too.
3. When builds up to 1.0.8 are a few percent of active iPhones, add `{ '/': `${SHORT_INVITE_PREFIX}?*` }` to `appleAppSiteAssociation` and flip the test in `lib/app-links/__tests__/associations.test.ts`. Apple's CDN and devices take days to pick it up.

## Older links

`/<locale>/invite/<username>` keeps working, because 1.0.7 and 1.0.8 still create it. Until it is turned off, anyone who knows or guesses a username can become that person's friend without approval. Turning it off means removing the username fallback in `resolveInvite` once those builds are gone.

## Consequences

Making the code shorter, or its life longer, needs the guessing math redone. Claiming `/i/` for iPhone before step 3 strands people on old builds. Redirecting `/i/` to a locale puts the long address back into chats.
