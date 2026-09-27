# Peefit Premium: RevenueCat production setup

The app expects one entitlement named `peefit_premium`, with monthly and annual packages. Complete these steps before purchase testing. Do not put RevenueCat secret keys in the mobile app.

## 1. Create the RevenueCat project and apps

1. Sign in at <https://app.revenuecat.com/> and create a project named **Peefit**.
2. Add an Android app using package name `com.peefit.mobile`.
3. Add the Google Play service credentials RevenueCat requests after the Google Play app exists.
4. Add an iOS app using bundle ID `com.peefit.mobile` after the Apple Developer account and App Store Connect app exist.

## 2. Create store products

Create auto-renewing subscriptions in each store using stable product identifiers. Recommended identifiers:

- `peefit_premium_monthly`
- `peefit_premium_annual`

In Google Play, activate both base plans and add license testers. In App Store Connect, place both products in one subscription group and add sandbox testers. Prices and trial terms are controlled in the stores, not hard-coded in Peefit.

## 3. Configure RevenueCat offerings

1. In RevenueCat, open **Product catalog → Entitlements**.
2. Create entitlement `peefit_premium`.
3. Attach both Android and iOS monthly/annual products to that entitlement.
4. Open **Product catalog → Offerings** and create an offering named `default`.
5. Add package `$rc_monthly` with the monthly store products.
6. Add package `$rc_annual` with the annual store products.
7. Mark `default` as the current offering.

## 4. Add public SDK keys to EAS

Copy the platform-specific public SDK keys from **RevenueCat → Project settings → API keys**. Add them to the development, preview, and production EAS environments:

- `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY`
- `EXPO_PUBLIC_REVENUECAT_IOS_API_KEY`

These are public mobile SDK keys. Never use a RevenueCat secret API key in an `EXPO_PUBLIC_` variable.

## 5. Apply and deploy the Supabase backend

1. Apply `supabase/migrations/20260928000000_revenuecat_premium.sql`.
2. Generate two independent random values of at least 32 bytes.
3. Save them as Supabase Edge Function secrets:
   - `REVENUECAT_WEBHOOK_AUTH`, stored including the `Bearer ` prefix.
   - `REVENUECAT_WEBHOOK_SIGNING_SECRET`.
4. Deploy `revenuecat-webhook` with JWT verification disabled. The repository's `supabase/config.toml` declares this external webhook behavior.
5. Redeploy `livekit-session`, because it now validates Premium entitlement for paid live rooms.

## 6. Configure the RevenueCat webhook

1. In RevenueCat, open **Project settings → Integrations → Webhooks**.
2. Add `https://nmqodwrvmkplexkpxqrx.supabase.co/functions/v1/revenuecat-webhook`.
3. Set the Authorization header to exactly the same value stored in `REVENUECAT_WEBHOOK_AUTH`.
4. Enable RevenueCat webhook signature delivery and use the same signing secret stored in `REVENUECAT_WEBHOOK_SIGNING_SECRET`.
5. Select production and sandbox events.
6. Send a test event and confirm a successful 200 response.

## 7. Test acceptance flows

Use store sandbox/license-test accounts on physical devices:

1. Buy monthly Premium and confirm premium posts/live sessions unlock.
2. Restart and reinstall Peefit, sign into the same Peefit account, and confirm access remains.
3. Use **Restore purchases** on a second device signed into the same store and Peefit accounts.
4. Cancel and confirm access continues until expiration.
5. Test expiration, refund, billing issue, pending payment, offline launch, and reconnect.
6. Confirm a non-Premium account cannot obtain a LiveKit viewer token or read premium creator posts.
7. Confirm the **Manage subscription** action opens the correct store subscription page.

The RevenueCat customer ID must equal the signed-in Supabase user UUID. The mobile provider enforces this with `Purchases.logIn(user.id)`.
