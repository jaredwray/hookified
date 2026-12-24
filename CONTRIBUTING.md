# Contributing to Hookified

Thank you for helping improve Hookified. A small example that shows the problem helps us test a fix.

Anyone can open an issue. Only maintainers and trusted collaborators can open pull requests.
[Read why Jared changed how he accepts open source contributions](https://jaredwray.com/blog/open-source-contributions).

## How to Contribute

Report suspected vulnerabilities privately. Follow the [security policy](SECURITY.md).

For everything else, [search existing issues](https://github.com/jaredwray/hookified/issues) first.
If someone already reported the problem, add your findings there.
Otherwise, [open an issue](https://github.com/jaredwray/hookified/issues/new/choose).

- **Report a bug.** Give the package and runtime versions. Include the smallest example or steps that reproduce the problem. Tell us what you expected and what happened. Include the hook name and the order in which the handlers run.
- **Request a feature.** Describe your goal, what you tried, and where the current behavior falls short. Show the result you need.
- **Improve the documentation.** Link to the page or section. Suggest a correction.
- **Share a diagnosis.** Add a possible cause or a test that fails. You do not need to prepare a patch.
- **Verify a fix.** Run the example again. Tell us which version you tested and what happened.

Remove credentials and private data from all examples and logs.

We credit contributors in issues, pull requests, and release notes. We usually release fixes and features once a month.

## Pull Requests for Collaborators

1. Create a branch for the change.
2. Run `pnpm install`.
3. Run `pnpm test`.
4. For a bug fix, check that the test fails before the fix and passes afterward.
5. Open a pull request. Link the relevant issue. Explain the change and how you verified it.
6. Address review feedback. Resolve conflicts. Make sure all required checks pass before merge.

# Test / Verify Exports

Hookified supports multiple module formats (ESM, CommonJS, and Browser) and it's important to verify that all export configurations work correctly. We have comprehensive export verification tests to ensure compatibility across all environments.

## Running Export Tests

To run the export verification tests:

```bash
pnpm vitest run test/exports.test.ts
```

Or run all tests including export verification:

```bash
pnpm test
```

## What Gets Tested

Our export verification tests cover:

### 1. **ESM Imports (Node.js)**
- Verifies that `import { Hookified, Eventified } from 'hookified'` works correctly
- Tests that all exported types and classes are accessible
- Validates basic functionality in ESM environment

### 2. **CommonJS Require**
- Verifies that `require('hookified')` works correctly
- Tests both Hookified and Eventified classes via CommonJS
- Runs in a separate `.cjs` file to ensure true CommonJS compatibility

### 3. **Browser Exports**
- Tests the `hookified/browser` subpath export
- Verifies both ESM (`dist/browser/index.js`) and IIFE (`dist/browser/index.global.js`) bundles exist
- Confirms source maps are generated

### 4. **TypeScript Definitions**
- Validates ESM type definitions (`.d.ts`)
- Validates CommonJS type definitions (`.d.cts`)
- Ensures all types (`HookFn`, `IHook`, `HookifiedOptions`, etc.) are exported

### 5. **Build Output**
- Confirms all distribution files are built correctly
- Verifies bundle contents include expected exports

## Testing CommonJS Separately

The CommonJS test runs in isolation to ensure true compatibility. You can run it independently:

```bash
node test/helpers/cjs-test.cjs
```

This executes a standalone CommonJS file that uses `require()` to import and test the package.

## Before Submitting Changes

If you modify the build configuration, export structure, or public API:

1. **Run the build**: `pnpm build`
2. **Run export tests**: `pnpm vitest run test/exports.test.ts`
3. **Run all tests**: `pnpm test`

This ensures your changes don't break compatibility with any supported module format.

# Code of Conduct

Please follow our [Code of Conduct](CODE_OF_CONDUCT.md) in all project discussions.
