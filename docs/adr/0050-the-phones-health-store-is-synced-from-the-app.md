# 0050. The phone's health store is synced by the app, and a typed weight always wins

Status: Accepted (2027-01-02)
Code: `apps/mobile-flutter/lib/services/health/health_sync.dart` (`HealthSync`), `apps/mobile-flutter/lib/services/health/health_channel.dart` (`HealthChannel`), `apps/mobile-flutter/lib/shell/health_sync_listener.dart` (`HealthSyncListener`), `lib/domain/health-sync/weights.ts` (`importWeights`), `lib/domain/weight/current-weight.ts` (`currentProfileWeight`, `loadDashboardWeight`), `lib/domain/weight/typed-weight.ts`

## Context

Kallo writes meals and typed weights to Apple Health and Health Connect, and reads weights and daily steps from them. Only the phone can reach either store, but meals are also logged, edited and deleted on the web. The Flutter package for this (`health` 14) saves a meal without an identifier, so an edited meal could not replace its first copy.

Two accounts can share a phone. iOS never tells an app that someone refused read access. A smart scale can bring in years of readings, including ones older than the person's Kallo account.

## Decision

- Each platform has a small native bridge behind one method channel, and the sync rules live in Dart only.
- The health store is the record of what Kallo has sent. Each entry carries an id made from the account, the kind and the meal id or date. A sync reads Kallo's own entries in a window, compares them with the server and writes the difference. Nothing else is stored on the phone to track it.
- A meal's version is `meals.updated_at`, which a trigger moves on every edit.
- Ids start with the first eight characters of the account id, and a sync only deletes ids with its own start. Signing in with a second account leaves the first one's entries alone.
- The window is 30 days the first time after a part is turned on, and stays 30 days until one such sync has gone through, then 7 days each time the app opens, and the one day that changed after a write in the app.
- `body_weight_log.health_reading_id` holds the store's id of the reading a day's weight came from, and is null for a typed weight. An import never changes a row where it is null, and typing over an imported weight clears it. Only weights typed into the log are written out. A weight set in Settings or at sign-up has no row in the log or point on the chart, so it stays in Kallo.
- `body_weight_log.health_measured_at` holds the moment of the reading. The latest reading of a day wins, whatever order the scale uploads them in.
- `user_profiles.weight_kg` holds only what the person typed: in onboarding, in Settings or in the weight log. An import or a removal never writes to it. `weight_typed_at` says when that number was last typed. Any weight that is saved counts as typed, so typing the old number again replaces a wrong reading. The Settings forms therefore send the weight only when the person changed it: a form left open would otherwise save an old number over a newer reading. A weight typed for a day in the log counts from noon UTC of that day, or from now if that is earlier. Noon UTC falls inside the same calendar day from UTC-12 to UTC+12, so a reading from the next morning in Hanoi is newer and one from the night before in Seattle is older. Accounts from before the column got the time of the migration.
- The current weight is worked out when it is read: the newest imported reading measured after `weight_typed_at`, otherwise the typed weight. Someone who never typed one gets the newest reading. Otherwise a person who typed 70 kg would be 80 kg again after connecting a scale they last used a year ago. An earlier version of this change copied imported weights into the profile and had to undo that on every deletion, moved date and late upload; each review round found another case it missed.
- `currentProfileWeight` names its tables in plain SQL on purpose. Drizzle drops table names from columns in a select on one table, and the lookup would then match every person's readings.
- New and deleted readings arrive through the store's own change cursor. A reading deleted in the health store removes the day it filled in Kallo, which has no screen for deleting a weight, so a wrong reading from a shared scale can be undone. Kallo keeps one reading a day, so after a deletion it reads the whole list again and takes the latest one left on that day. Health Connect lets an app move a reading to another day under the same id, so an import first clears that id from any other day. Kallo never infers a deletion from a reading that is missing in a range: on iOS, withdrawn access looks exactly like that. The cursor is saved only after a first reading has arrived. Someone who refuses access and allows it later still gets their history.
- Before every request and every write, the sync checks that the same account is still signed in and the part is still on. A session that changes halfway must not send one person's weights to another's account.
- On iOS, replacing an entry deletes the old one before saving the new one. The other order would leave the old meal's nutrient samples behind if the app died in between, and those count twice and are never cleaned up. A missing entry is written again by the next sync of that day.
- Imported weights and steps do not change calorie targets.
- Steps are stored in `daily_steps` and shown only as today's total on the Health page. Nothing else reads them yet.
- Nothing runs in the background. The sync runs while the app is open.

## Consequences

The dashboard starts from the newest row of the weight log and Settings from the profile, as before this change. They can differ for someone who edits the weight in Settings after logging one.

A web edit to a meal more than 7 days old reaches the health store only if that day is changed again in the app. Deleting a Kallo entry in the Health app brings it back on the next sync while the part is on; turning the part off is how to stop it. Turning it off leaves what was already written.

Several readings on one day keep only the latest. If that one is deleted later, the day stays empty until the next reading, and an earlier reading from the same day is not restored.

After a reinstall the weight cursor is gone, so up to a year of readings is read again. Health Connect gives an app 30 days of history without a further permission, so Android imports less than iOS.

Someone who becomes Premium gets micronutrients on meals saved or edited from then on. Older entries keep the four macros they were written with.

`daily_steps` takes about 100 bytes per person and day with its index, so 1,000 people syncing for a year use about 36 MB of the 500 MB plan.
