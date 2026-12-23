# Google Play release

1. **Play Console** > Create app: name and texts from `store-listing.md`. App, Free. Package name `com.customercareone.shiftroster` (cannot be changed after the first upload).
2. **App content** forms: privacy policy `https://shiftroster.customercareone.com/privacy/`, data safety from `data-safety.md`, target audience 18 and over, content rating questionnaire (Utility), Advertising ID: Yes.
3. **Internal testing** > upload the `.aab`, add yourself, install and try it.
4. **Closed testing**: a personal account created after 13 November 2023 needs at least 12 testers who stay opted in for 14 days in a row before it can apply for production.
5. **AdMob**: versions 1.0.0 and 1.1.0 have no adverts, because the AdMob app is not set up yet. To add them:
   - AdMob > Apps > Add app > Android. Put its app ID in `android/app/src/main/res/values/strings.xml` (`admob_app_id`).
   - Make a Banner ad unit. Enter its ID on the admin page > Android app.
   - AdMob > Privacy & messaging: publish the European consent message.
   - Raise `versionCode` in `android/app/build.gradle`, build and upload. Set "Contains ads: Yes". Then switch the banner on in the admin page.
   - These versions ignore the switch, so nothing breaks if it is on early.

## Signing

The upload key is not in this repository. Keep `upload.jks` and its password somewhere safe. To build on GitHub, add two secrets under Settings > Secrets and variables > Actions: `ANDROID_KEYSTORE_BASE64` (output of `base64 -w0 upload.jks`) and `ANDROID_KEYSTORE_PASSWORD`.

Every upload needs a higher `versionCode`.
