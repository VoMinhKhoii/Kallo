# 0050. The phone's health store is synced by the app, and a typed weight always wins

Status: Accepted (2027-01-02)
Code: `apps/mobile-flutter/lib/services/health/health_sync.dart` (`HealthSync`), `apps/mobile-flutter/lib/services/health/health_channel.dart` (`HealthChannel`), `apps/mobile-flutter/lib/shell/health_sync_listener.dart` (`HealthSyncListener`), `lib/domain/health-sync/weights.ts` (`importWeights`), `lib/domain/weight/current-weight.ts` (`findCurrentWeight`)

## Context

Kallo writes meals and typed weights to Apple Health and Health Connect, and reads weights and daily steps from them. Only the phone can reach either store, but meals are also logged, edited and deleted on the web. The Flutter package for this (`health` 14) saves a meal without an identifier, so an edited meal could not replace its first copy.

Two accounts can share a phone. iOS never tells an app that someone refused read access. A smart scale can bring in years of readings, including ones older than the person's Kallo account.

## Decision

- Each platform has a small native bridge behind one method channel, and the sync rules live in Dart only.
- The health store is the record of what Kallo has sent. Each entry carries an id made from the account, the kind and the meal id or date. A sync reads Kallo's own entries in a window, compares them with the server and writes the difference. Nothing else is stored on the phone to track it.
- A meal's version is `meals.updated_at`, which a trigger moves on every edit.
- Ids start with the first eight characters of the account id, and a sync only deletes ids with its own start. Signing in with a second account leaves the first one's entries alone.
- The window is 30 days the first time after a part is turned on, and stays 30 days until one such sync has gone through, then 7 days each time the app opens, and the one day that changed after a write in the app.
- `body_weight_log.health_reading_id` holds the store's id of the reading a day's weight came from, and is null for a typed weight. An import never changes a row where it is null, and typing over an imported weight clears it. Only typed weights are written out.
- `body_weight_log.health_measured_at` holds the moment of the reading. The latest reading of a day wins, whatever order the scale uploads them in.
- `user_profiles.weight_typed_at` is set when someone saves a new weight in onboarding or Settings, which writes no row to the weight log. Saving the same number does not move it, because those forms send the weight with every other change. A reading measured before that moment is drawn in the history, and it never becomes the current weight or replaces the one in the profile. Otherwise someone who typed 70 kg would be 80 kg again after connecting a scale they last used a year ago. Accounts from before this column got the time of the migration, so their older readings are history too.
- An import or a removal changes the profile only when the current weight is an imported one before or after it. Nothing else writes over a weight someone typed.
- New and deleted readings arrive through the store's own change cursor. A reading deleted in the health store removes the day it filled in Kallo, which has no screen for deleting a weight, so a wrong reading from a shared scale can be undone. Health Connect lets an app move a reading to another day under the same id, so an import first clears that id from any other day. Kallo never infers a deletion from a reading that is missing in a range: on iOS, withdrawn access looks exactly like that. The cursor is saved only after a first reading has arrived. Someone who refuses access and allows it later still gets their history.
- Before every request and every write, the sync checks that the same account is still signed in and the part is still on. A session that changes halfway must not send one person's weights to another's account.
- On iOS, replacing an entry deletes the old one before saving the new one. The other order would leave the old meal's nutrient samples behind if the app died in between, and those count twice and are never cleaned up. A missing entry is written again by the next sync of that day.
- Imported weights and steps do not change calorie targets.
- Steps are stored in `daily_steps` and shown only as today's total on the Health page. Nothing else reads them yet.
- Nothing runs in the background. The sync runs while the app is open.

## Consequences

A web edit to a meal more than 7 days old reaches the health store only if that day is changed again in the app. Deleting a Kallo entry in the Health app brings it back on the next sync while the part is on; turning the part off is how to stop it. Turning it off leaves what was already written.

Several readings on one day keep only the latest. If that one is deleted later, the day stays empty until the next reading, and an earlier reading from the same day is not restored.

Deleting the only weight an account has, when it was imported, leaves the profile on that number until the next weigh-in. The weight from sign-up was replaced when the reading arrived, and an empty weight would lock the goal page.

After a reinstall the weight cursor is gone, so up to a year of readings is read again. Health Connect gives an app 30 days of history without a further permission, so Android imports less than iOS.

Someone who becomes Premium gets micronutrients on meals saved or edited from then on. Older entries keep the four macros they were written with.

`daily_steps` takes about 100 bytes per person and day with its index, so 1,000 people syncing for a year use about 36 MB of the 500 MB plan.
