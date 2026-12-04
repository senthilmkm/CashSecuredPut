# iOS production build checklist

Use this before every `eas build --platform ios --profile production`. The build uploads the latest git commit. Uncommitted app edits are not included. Store screenshots are not part of the binary.

Run the commands from `C:\Workspaces\CashSecuredPut` in PowerShell. Separate commands with `;`, not `&&`.

## 1. Version

These four must show the same marketing version, for example `1.3.0`:

- `app.json` → `expo.version`
- `package.json` → `version`
- `package-lock.json` → the root `version` and `packages[""].version`
- `src/screens/Settings.tsx` → `CashSecuredProfit v1.3.0 (Expo SDK 57)`

`eas.json` has no marketing version. Leave it that way.

`app.json` → `ios.buildNumber` is ignored. EAS production uses the remote build number and increments it. A failed request can still consume a number. The next build must only be higher than the last build uploaded to App Store Connect. Apple does not require the numbers to be consecutive.

`runtimeVersion` policy is `appVersion` in `app.json`. An EAS Update reaches installs of that same marketing version only.

## 2. Config that stays as-is

- `eas.json` → `cli.appVersionSource` is `remote`
- `eas.json` → `build.production.autoIncrement` is `true`
- `eas.json` → `build.production.channel` is `production`
- `eas.json` → `submit.production.ios.ascAppId` is `6813191912`
- `app.json` → `ios.bundleIdentifier` is `com.senthil.CashSecuredProfit`
- `app.json` plugins are only `expo-splash-screen` and `expo-build-properties` with iOS deployment target `16.4`
- `expo-device-check` stays a local module in `package.json` (`file:modules/expo-device-check`). Do not add it to `app.json` plugins.

Do not start an Android build from this checklist.

## 3. Tooling

```powershell
eas --version
```

If it says a newer `eas-cli` is available, upgrade before building:

```powershell
npm install -g eas-cli
```

## 4. Local checks

```powershell
npx tsc --noEmit
npm test
npx expo config --type public --json
npx expo export --platform ios --output-dir .expo-export-check
Remove-Item -Recurse -Force .expo-export-check
git status --short
```

Pass looks like this:

- `tsc` exits with no errors
- Tests report `0 failed` for both free-tier and math
- Expo config `version` matches the marketing version, and `sdkVersion` is `57.0.0`
- The iOS export finishes and prints the bundle. Metro `NO_COLOR` / `FORCE_COLOR` warnings can be ignored
- `git status` shows no app-file changes. Untracked `store-screenshots/` is fine and is not uploaded

Delete `.expo-export-check` even when the export fails, then fix the error and export again.

## 5. Build and submit

```powershell
eas build --platform ios --profile production --auto-submit
```

During the run, confirm:

- Environment `production` loads
- The remote build number increments from the previous EAS value
- Bundle identifier is `com.senthil.CashSecuredProfit`
- Credentials are ready
- The project compresses, uploads, and receives a build URL

The `ios.buildNumber` warning is expected. It does not fail the build.

After the build finishes, confirm that build is attached to the matching version in App Store Connect, then submit it for review.

## 6. When the command fails

**503 Service Unavailable, after "Uploaded to EAS".** Expo accepted the archive and then failed to create the build. The app config is not the cause. Check https://status.expo.dev, upgrade `eas-cli` if it is behind, and run the same command again. Expect the remote build number to have moved ahead by one.

**Failure before upload.** Read the error. Usual causes are a version mismatch, a TypeScript or export error, an Apple login problem, or a credentials problem. Fix that and repeat from step 4. Do not bump the marketing version just to retry.

**Build number already used.** Leave `ios.buildNumber` in `app.json` unchanged. EAS will pick the next remote number.
