[![npm](https://img.shields.io/npm/v/@nativescript-community/sentry.svg)](https://www.npmjs.com/package/@nativescript-community/sentry)
[![npm](https://img.shields.io/npm/dt/@nativescript-community/sentry.svg?label=npm%20downloads)](https://www.npmjs.com/package/@nativescript-community/sentry)
[![GitHub forks](https://img.shields.io/github/forks/nativescript-community/sentry.svg)](https://github.com/nativescript-community/sentry/network)
[![GitHub stars](https://img.shields.io/github/stars/nativescript-community/sentry.svg)](https://github.com/nativescript-community/sentry/stargazers)

NativeScript plugin for [Sentry](https://sentry.io) — error monitoring, performance tracing, and structured logs.

Built on **Sentry JS SDK v10** and **Android SDK 8.x**.


[](#installation)

# Installation

```sh
ns plugin add @nativescript-community/sentry
```

Be sure to run a new build after adding plugins to avoid any issues.

> **Upgrading from v4.6.x (Sentry SDK v7)?** See the [Migration Guide](#migration-from-sentry-sdk-v7) below.


[](#configuration)

# Configuration


[](#webpack-)

## Webpack

You will need to add something like this to your webpack config so that the source maps get uploaded. `auth` and `project` are omitted here as they come from a `.sentryclirc` config file.

* `SOURCEMAP_REL_DIR`: typically set to `../../sourcemaps`
* `SENTRY_PREFIX`: defaults to `app:///`

```javascript
if (!!sentry && !!uploadSentry) {
  config.devtool = false;
  config.plugins.push(
      new webpack.SourceMapDevToolPlugin({
          append: `\n//# sourceMappingURL=${process.env.SENTRY_PREFIX}[name].js.map`,
          filename: join(process.env.SOURCEMAP_REL_DIR, '[name].js.map')
      })
  );
  let appVersion;
  let buildNumber;
  if (isAndroid) {
      const gradlePath = `${appResourcesPath}/Android/app.gradle`;
      const gradleData = readFileSync(gradlePath, 'utf8');
      appVersion = gradleData.match(/versionName "((?:[0-9]+\.?)+)"/)[1];
      buildNumber = gradleData.match(/versionCode ([0-9]+)/)[1];
  } else if (isIOS) {
      const plistPath = `${appResourcesPath}/iOS/Info.plist`;
      const plistData = readFileSync(plistPath, 'utf8');
      appVersion = plistData.match(/<key>CFBundleShortVersionString<\/key>[\s\n]*<string>(.*?)<\/string>/)[1];
      buildNumber = plistData.match(/<key>CFBundleVersion<\/key>[\s\n]*<string>([0-9]*)<\/string>/)[1];
  }
  config.plugins.push(
      new SentryCliPlugin({
          urlPrefix: 'app:///',
          rewrite: true,
          release: `${nconfig.id}@${appVersion}+${buildNumber}`,
          dist: `${buildNumber}.${platform}`,
          ignoreFile: '.sentrycliignore',
          include: [join(dist, process.env.SOURCEMAP_REL_DIR)]
      })
  );
}
```

### Debug mode

For debug mode to work correctly you will need to add this to your webpack config (see the demo app):

```js
nsWebpack.chainWebpack(config => {
    config.entry('bundle').prepend('@nativescript-community/sentry/process');
});
```


[](#fastlane)

## Fastlane

If you use Fastlane you can create releases and upload dSYMs automatically. Install the plugin:

```sh
fastlane add_plugin sentry
```

Also install `nativescript-set-version` to read the app version and build number:

```sh
npm install -D nativescript-set-version
```

Example `Fastfile` steps:

```ruby
# Create release
version = ""
versionCode = ""
Dir.chdir("..") do
  version     = sh("./node_modules/.bin/get-version", platform, "version").gsub(/\n/, '')
  versionCode = sh("./node_modules/.bin/get-version", platform, "code").gsub(/\n/, '')
end
sentry_create_release(version: version)

# Upload dSYMs (iOS)
sentry_upload_dsym
```


[](#usage-in-the-app)

# Usage in the app

## Basic initialisation

```typescript
import * as Sentry from '@nativescript-community/sentry';

Sentry.init({
    dsn: 'https://<key>@sentry.io/<project>',
    debug: __DEV__,
    enableAutoPerformanceTracking: true,
});
```

Call `Sentry.init()` as early as possible — ideally before any other application code runs.

### Common init options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `dsn` | `string` | — | Your Sentry DSN (**required**) |
| `debug` | `boolean` | `false` | Print SDK debug output |
| `environment` | `string` | — | e.g. `'production'` / `'staging'` |
| `release` | `string` | — | Override the release string |
| `dist` | `string` | — | Override the dist string |
| `enableNative` | `boolean` | `true` | Enable the native SDK layer |
| `enableNativeCrashHandling` | `boolean` | `true` | Capture native crashes |
| `enableAutoSessionTracking` | `boolean` | `true` | Track session health |
| `enableAutoPerformanceTracking` | `boolean` | `true` | Enable hybrid-mode performance data from the native layer (app-start times, frame tracking). Required for `NativescriptTracing` to receive native measurements. |
| `attachScreenshot` | `boolean` | `false` | Attach a screenshot to error events |
| `enableLogs` | `boolean` | `false` | Enable [structured log capture](#structured-logs-new) |
| `logsOrigin` | `'all' \| 'js' \| 'native'` | `'all'` | Which log origins to capture |


[](#reporting-errors)

## Reporting errors

### Unhandled errors

The SDK automatically captures unhandled NativeScript errors (both JS and native) via a [custom error handler](https://docs.nativescript.org/core-concepts/error-handling). No extra setup is required.

### Handled errors

```typescript
import * as Sentry from '@nativescript-community/sentry';

try {
    // potentially failing code
} catch (error) {
    Sentry.captureException(error);
}
```

### Promise rejections

```typescript
import * as Sentry from '@nativescript-community/sentry';

someAsyncOperation()
    .catch((error) => {
        Sentry.captureException(error);
    });
```


[](#sending-diagnostic-data)

## Diagnostic data

The SDK automatically attaches:

* Full JavaScript (and native) stack traces
* Device model and OS version
* App version and build number
* Release stage (production, debug, etc.)
* Battery state and device orientation
* A device-specific identifier (when `sendDefaultPii` is enabled)


[](#identifying-users)

## Identifying users

```typescript
Sentry.setUser({ id: '42', email: 'john.doe@example.com' });

// Clear user on logout
Sentry.setUser(null);
```


[](#logging-breadcrumbs)

## Breadcrumbs

Breadcrumbs are short log statements attached to the next event to help diagnose what led up to a crash.

### Custom breadcrumbs

```typescript
Sentry.addBreadcrumb({
    category: 'ui',
    message: 'User tapped checkout button',
    level: 'info',
});
```


[](#structured-logs-new)

## Structured logs (new in v5)

Sentry v10 introduces **structured logs** — distinct from error events, they appear in the Sentry UI under the **Logs** tab.

### Enable log capture

```typescript
Sentry.init({
    dsn: 'https://<key>@sentry.io/<project>',
    enableLogs: true,
    // logsOrigin: 'all',  // 'all' | 'js' | 'native' — default: 'all'
});
```

When `enableLogs: true` the SDK wraps `console.log/info/warn/error/debug` and forwards each call to Sentry as a structured log entry.

### `logsOrigin` option

| Value | Behaviour |
|-------|-----------|
| `'all'` (default) | Captures both JS console calls and native logs |
| `'js'` | JS console calls only — native layer is not involved |
| `'native'` | Native logs only — JS console calls are not forwarded |


[](#performance-tracing)

## Performance tracing

Add the `NativescriptTracing` integration and provide a routing instrumentation to automatically create navigation spans.

```typescript
import * as Sentry from '@nativescript-community/sentry';
import {
    NativescriptTracing,
    RoutingInstrumentation,
} from '@nativescript-community/sentry';

// Create a routing instrumentation for your navigation library
class AppRouting extends RoutingInstrumentation {
    public static instrumentationName = 'app-router';
    public readonly name = AppRouting.instrumentationName;

    public registerRoutingInstrumentation(listener, beforeNavigate, onConfirmRoute) {
        super.registerRoutingInstrumentation(listener, beforeNavigate, onConfirmRoute);
        // Hook into your navigation events here and call:
        //   this.onRouteWillChange({ name: routeName })
    }
}

const routing = new AppRouting();

Sentry.init({
    dsn: 'https://<key>@sentry.io/<project>',
    integrations: [
        new NativescriptTracing({
            routingInstrumentation: routing,
            // idleTimeoutMs: 1000,       // default
            // finalTimeoutMs: 600_000,   // default
            // enableAppStartTracking: true,
            // enableNativeFramesTracking: true,
            // enableStallTracking: true,
            // stallThresholdMs: 50,
            // ignoreEmptyBackNavigationTransactions: true,
        }),
    ],
    tracesSampleRate: 1.0,
});
```

### `NativescriptTracingOptions`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `routingInstrumentation` | `RoutingInstrumentationInstance` | — | Omit to disable automatic navigation tracing |
| `idleTimeoutMs` | `number` | `1000` | Time (ms) to wait after last child span before auto-finishing |
| `finalTimeoutMs` | `number` | `600_000` | Hard deadline (ms) after which the span is forcefully finished |
| `enableAppStartTracking` | `boolean` | `true` | Attach native app-start time to the first navigation span |
| `enableNativeFramesTracking` | `boolean` | `true` | Attach slow/frozen frame counts via the native layer |
| `enableStallTracking` | `boolean` | `true` | Measure JS event-loop stalls and attach as span measurements |
| `stallThresholdMs` | `number` | `50` | Minimum delay (ms) before an event-loop iteration counts as a stall |
| `enableUserInteractionTracing` | `boolean` | `false` | Enable [user interaction spans](#user-interaction-tracing) |
| `ignoreEmptyBackNavigationTransactions` | `boolean` | `true` | Drop back-navigation spans with no child spans (reduces noise) |
| `beforeNavigate` | `(ctx) => ctx \| null` | identity | Modify or drop navigation span options before the span starts |

### Manual navigation spans

If you do not use a routing instrumentation (or want finer control), start navigation spans yourself:

```typescript
import { startIdleNavigationSpan } from '@nativescript-community/sentry';

frame.on('navigated', (args) => {
    startIdleNavigationSpan({ name: args.entry.moduleName });
});
```

### Event-loop stall measurements

When `enableStallTracking: true` (the default), three measurements are attached to every navigation span:

| Measurement | Unit | Description |
|-------------|------|-------------|
| `stall_count` | — | Number of event-loop stalls detected |
| `stall_total_time` | ms | Total cumulative stall time |
| `stall_longest_time` | ms | Duration of the longest single stall |

A stall is counted when a `setTimeout` callback fires more than `stallThresholdMs` ms late.

You can also use `StallTrackingInstrumentation` directly to attach stall measurements to any span, including user interaction spans:

```typescript
import { StallTrackingInstrumentation } from '@nativescript-community/sentry';
import { getClient } from '@sentry/core';

const stallTracking = new StallTrackingInstrumentation({ minimumStallThreshold: 50 });

// After starting a span:
stallTracking.trackSpan(getClient(), mySpan);
```


[](#user-interaction-tracing)

### User interaction tracing

When `enableUserInteractionTracing: true`, call `startUserInteractionSpan` on the `NativescriptTracing` integration instance to start an idle transaction for a button tap or any other UI interaction. The span is named `<currentRoute>.<elementId>` in Sentry.

```typescript
import { getClient } from '@sentry/core';
import { NativescriptTracing } from '@nativescript-community/sentry';

// In a tap / gesture handler:
function onCheckoutTapped() {
    const tracing = getClient()?.getIntegrationByName<NativescriptTracing>('NativescriptTracing');
    const span = tracing?.startUserInteractionSpan({
        elementId: 'checkout-button', // unique ID for the element on this screen
        op: 'ui.action.click',
    });

    // Any spans started while this span is active become its children.
    // The span auto-finishes after idleTimeoutMs of no child activity.
}
```

The `op` value is typically one of:

| Value | When to use |
|-------|-------------|
| `'ui.action'` | Generic interaction |
| `'ui.action.click'` | Tap / button press |
| `'ui.action.swipe'` | Swipe gesture |

Requires `routingInstrumentation` to be configured so the current route name is known when the span is created. Stall measurements are attached automatically when `enableStallTracking: true`.

[](#migration-from-sentry-sdk-v7)

## Migration from Sentry SDK v7

This version upgrades the underlying Sentry JS SDK from **v7** to **v10** and the Android native SDK from **7.x** to **8.x**. Most of the changes are internal, but there are a few user-facing breaking changes.

### Removed packages

The following packages were merged into `@sentry/core` in v8 and no longer exist as separate packages. Remove them from your `package.json` if you imported from them directly:

- `@sentry/hub` — use `getClient()`, `getCurrentScope()`, `getGlobalScope()`, `getIsolationScope()` from `@sentry/core`
- `@sentry/tracing` — use `startSpan()`, `startInactiveSpan()` from `@sentry/core`
- `@sentry/integrations` — integrations now live in `@sentry/core` or `@sentry/browser`
- `@sentry/types` — types are re-exported from `@sentry/core`
- `@sentry/utils` — utilities are re-exported from `@sentry/core`

### Hub is gone

```typescript
// v7
import { getCurrentHub } from '@sentry/hub';
const client = getCurrentHub().getClient();

// v10
import { getClient } from '@sentry/core';
const client = getClient();
```

```typescript
// v7
import { Hub, makeMain } from '@sentry/hub';

// v10 — no Hub; use scope APIs directly
import { getCurrentScope, getGlobalScope, withScope } from '@sentry/core';
```

### Transactions → Spans

`startTransaction()` and the `Transaction` class are removed. Use the span APIs instead:

```typescript
// v7
const transaction = Sentry.startTransaction({ name: 'my-operation' });
transaction.finish();

// v10
import { startSpan } from '@sentry/core';
startSpan({ name: 'my-operation' }, (span) => {
    // work here
});
```

### `setMeasurement` is now a standalone function

```typescript
// v7
transaction.setMeasurement('lcp', 200, 'millisecond');

// v10
import { setMeasurement } from '@sentry/core';
setMeasurement('lcp', 200, 'millisecond', span);
```

### Removed tracing options

The following `NativescriptTracingOptions` fields were removed or renamed:

| Removed | Replacement |
|---------|-------------|
| `traceFetch` / `traceXHR` | Use `httpClientIntegration` from `@sentry/browser` |

`enableStallTracking` and `enableUserInteractionTracing` are both still available.


[](#demos-and-development)

## Demos and Development


### Repo Setup

The repo uses submodules. If you did not clone with ` --recursive` then you need to call
```
git submodule update --init
```

The package manager used to install and link dependencies must be `pnpm` or `yarn`. `npm` wont work.

To develop and test:
if you use `yarn` then run `yarn`
if you use `pnpm` then run `pnpm i`

**Interactive Menu:**

To start the interactive menu, run `npm start` (or `yarn start` or `pnpm start`). This will list all of the commonly used scripts.

### Build

```bash
npm run build.all
```
WARNING: it seems `yarn build.all` wont always work (not finding binaries in `node_modules/.bin`) which is why the doc explicitly uses `npm run`

### Demos

```bash
npm run demo.[ng|react|svelte|vue].[ios|android]

npm run demo.svelte.ios # Example
```

Demo setup is a bit special in the sense that if you want to modify/add demos you dont work directly in `demo-[ng|react|svelte|vue]`
Instead you work in `demo-snippets/[ng|react|svelte|vue]`
You can start from the `install.ts` of each flavor to see how to register new demos 


[](#contributing)

## Contributing

### Update repo 

You can update the repo files quite easily

First update the submodules

```bash
npm run update
```

Then commit the changes
Then update common files

```bash
npm run sync
```
Then you can run `yarn|pnpm`, commit changed files if any

### Update readme 
```bash
npm run readme
```

### Update doc 
```bash
npm run doc
```

### Publish

The publishing is completely handled by `lerna` (you can add `-- --bump major` to force a major release)
Simply run 
```shell
npm run publish
```

### modifying submodules

The repo uses https:// for submodules which means you won't be able to push directly into the submodules.
One easy solution is t modify `~/.gitconfig` and add
```
[url "ssh://git@github.com/"]
	pushInsteadOf = https://github.com/
```

[](#questions)

## Questions

If you have any questions/issues/comments please feel free to create an issue or start a conversation in the [NativeScript Community Discord](https://nativescript.org/discord).