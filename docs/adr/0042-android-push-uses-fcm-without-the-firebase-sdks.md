# 0042. Android push uses Firebase Cloud Messaging, data only, without the Firebase SDKs

Status: Accepted (2026-12-22)
Code: `lib/infra/push/fcm.ts` (`createFcmSender`), `lib/infra/push/sender.ts` (`getPushSender`), `lib/domain/notifications/contracts.ts` (`pushTokenBodySchema`), `lib/domain/reminders/load.ts` (`loadCandidates`)

## Context

iOS push goes straight to Apple, with no relay and no SDK. Android has no such route: to reach an app that is in the background, a push has to go through Firebase Cloud Messaging (FCM).

FCM can deliver two kinds of message. With a `notification` block, Android draws the notice itself while the app is in the background, and the app's code does not run. It could not show the sender's avatar or the reminder buttons the way iOS does. With only `data`, the app gets the message and draws the notice.

Google offers a server SDK (`firebase-admin`) and a Flutter plugin (`firebase_messaging`). The server makes one HTTP request and already runs with a Google service account. The app already has a method channel for push (`com.khoivo.nham/push`).

## Decision

- iOS stays on APNs. Android goes through the FCM HTTP v1 API.
- Every Android message is data only, at `HIGH` priority with `ttl: 0s`. The text, category and sender travel as `n_*` keys beside the deep-link keys iOS already gets.
- The server calls the API with `fetch` and the Cloud Run service account's metadata-server token. There is no key file and no `firebase-admin`.
- The app uses no `firebase_*` Flutter plugin.
- Each transport is on only when its own settings are. `getPushSender` lists the platforms it can reach and the reminder tick only picks people with a device on one of them, so nobody's reminder is marked sent when their platform is switched off.
- A registration is deleted only on 404 `UNREGISTERED` and 403 `SENDER_ID_MISMATCH`.

## Consequences

- Adding a `notification` block would make Android draw background notices itself, without avatars or reminder buttons.
- If the app fails to draw a message, the person sees nothing. The server cannot tell, because FCM has already accepted it.
- `ttl: 0s` means a phone that is offline when the push is sent never gets it. iOS behaves the same way, and the Activity feed still has the social events.
- A wrong `FCM_PROJECT_ID` answers `SENDER_ID_MISMATCH` and deletes registrations until it is fixed. Each phone registers again when the app is next opened. This differs from APNs, where the error a wrong setting causes (`BadDeviceToken`) deletes nothing.
- A phone without Google Play services gets no push.
- A laptop has no metadata server, so local runs cannot send to Android without a scratch script.

This record is retired if Android gets a push route that does not go through Google, or if the app starts needing another Firebase product whose SDK would bring messaging with it.
