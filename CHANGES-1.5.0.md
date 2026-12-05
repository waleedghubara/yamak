# Yamak 1.5.0 — what's new (both apps)

Build both iOS apps from this source. Version **1.5.0**.
The server is already live for 1.5.0. Older app versions keep working as they are.

## iOS build — what changed for you

Almost nothing. Same bundle IDs, same Codemagic workflows, same signing.

| | 1.4.4 | 1.5.0 |
|---|---|---|
| Customer bundle ID | `com.waleedghubara.yamak.customer` | same |
| Captain bundle ID | `com.waleedghubara.yamak.captain` | same |
| Customer extensions | Live Activity (`LIVE_ACTIVITY: "1"`) | same — keep `"1"` |
| Share Extension | off (`SHARING_EXTENSION: "0"`) | same — keep `"0"` |
| Info.plist / entitlements | — | identical to 1.4.4 except the version (checked with `expo prebuild`) |
| New iOS permissions | — | none |

- `modules/yamak-native/` is new. It is an **Android-only** local Expo module
  (`"platforms": ["android"]`). Nothing is built, linked or signed on iOS, and the
  JavaScript treats it as optional, so on iPhone it simply does nothing.
- Captain notification sound `assets/yamak_ring.wav` is trimmed to **29 seconds**
  in this source. iOS plays custom notification sounds only when they are
  shorter than 30 seconds.
- **Live trip tracking (customer, iOS 16.2+):** the existing Live Activity now
  shows the captain's arrival countdown with a progress bar, then «وصلك يمك»
  when the captain arrives, then the trip to the destination. It uses the same
  `LiveActivity` extension and App ID (`com.waleedghubara.yamak.customer.LiveActivity`)
  as before. No push token or extra capability is needed: the app updates it locally.

## New in the customer app («يمك تكسي»)
- **Yamak gifts:** a progress line fills with every completed ride; when it is full
  a surprise box opens with a discount voucher. A spin wheel gives a discount
  voucher every 48 hours. A birthday gift. Vouchers apply automatically to the next
  ride. No purchase of any kind is involved.
- Live trip tracking outside the app (lock screen), see above.
- Before ordering: the nearest captain's arrival time and how many captains are online.
- "Request a call" from support. A Yamak staff member calls the user back.
- Cancellation rules: free within the first minutes; after that, a small fee is added
  to the next ride and goes to the captain (free if the captain is late).
- After the captain has really arrived (checked by GPS, within 300 m), only the
  captain can cancel. The customer sees a hint.
- Old ride notifications are cleared when the app opens.
- «Khatti» (monthly lines) improvements and general fixes.

## New in the captain app («يمك كابتن»)
- New ride-request screen: fare, captain's net and commission, minutes to the
  customer, a route sketch. Several requests at once, with a choice between them.
- Captain rewards: commission-free rides, a weekly spin wheel, and a weekly
  "top 20 captains" board (captain code only, no names).
- «وصلت» (arrived) works only within 300 m of the customer.
- "The customer didn't come out" button after the waiting time.
- Distinct sounds: new request, customer cancelled, customer is waiting.
- "Captain guide" section and "Request a call" from support.
- Android-only additions (do not affect iOS): request over other apps, a floating
  bubble, a full-screen request, one-tap permission setup, a home-screen widget.

## Verified before sending (on this exact source)
- `npx tsc --noEmit`: 0 errors
- `npx expo config --type public`: both variants resolve, version 1.5.0, your bundle IDs
- `npx expo prebuild -p ios --clean` for both variants: workspaces `ymktksy` /
  `ymkkabtn` (same names as your `codemagic.yaml`), `LiveActivity` target present in
  the customer project, Info.plist and entitlements identical to 1.4.4 except the version
- `npx expo export --platform ios` for both variants: the JavaScript bundle builds
- Every server endpoint both apps call was tested against the live server code

## ⚠️ Please
1. **TestFlight first.** Upload both builds to TestFlight and add the Yamak owner
   (Yusuf) as a tester. He installs and tests on his own iPhone. **Submit for review
   only after he confirms.**
2. **Don't build Android from this source for Google Play.** The Android `.aab` files
   are built and signed on our side and sent to you ready. An Android bundle built
   here would have a different signing key and Google Play would reject it.
