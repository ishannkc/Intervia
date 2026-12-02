# buffer-equal-constant-time (local fork)

Drop-in replacement for `buffer-equal-constant-time@1.0.1`.

## Why this exists

The upstream package reads `require('buffer').SlowBuffer.prototype` at module
load time. Node.js 26 removed the long-deprecated `SlowBuffer` export, so the
require crashes with:

```
TypeError: Cannot read properties of undefined (reading 'prototype')
```

That crash propagates through `jwa` -> `jws` -> `jsonwebtoken` /
`firebase-admin` (and `google-auth-library`), which makes any server-side
Firebase Admin import fail under Turbopack with:

```
Error: Failed to load external module firebase-admin/app
```

This fork keeps the exact same API (`bufferEq`, `.install()`, `.restore()`)
without referencing `SlowBuffer`.

## How it is wired up

`package.json` has a `postinstall` script:

```json
"postinstall": "node scripts/patch-buffer-equal-constant-time.cjs"
```

After every `npm install` / `npm ci`, that script walks `node_modules`, finds
installed copies of `buffer-equal-constant-time` whose `index.js` still uses
`SlowBuffer`, and replaces them with `index.js` from this directory. If the
package is missing or already fixed, the script is a no-op.

A postinstall patch is used instead of an npm `overrides` entry because npm
resolves `file:` overrides relative to the dependent package, which produces a
lockfile that `npm ci` rejects.

Note: `npm ci --ignore-scripts` skips the patch. Don't use that flag on Node 26
until upstream fixes the package.

## Removal

Once the project targets Node.js 24 LTS or the dependency ships an upstream
fix, delete this directory, `scripts/patch-buffer-equal-constant-time.cjs`, and
the `postinstall` script entry.
