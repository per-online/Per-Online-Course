# Independent acceptance contract: static PER hosting spike

This suite is authored from `.per-local/decisions/planning-direction.md`, `.per-local/curriculum.md`, and the approved spike scope, not from application code or existing tests. Only the public build artifact and unauthenticated HTTP responses are automated seams. Tests in this directory are frozen after the test-only baseline commit. Subsequent edits need a separate parent/user-approved test-author task, not an implementation failure.

## Run directly with Node

Use the repository root and a Node version supported by the project. No dependency installation or application-controlled test script is needed to run these checks.

```sh
node --test tests/acceptance/artifact.test.mjs
DIST_DIR=/absolute/path/to/static-output node --test tests/acceptance/artifact.test.mjs
SITE_BASE_URL=https://your-host.example node --test tests/acceptance/http.test.mjs
DIST_DIR=/absolute/path/to/static-output SITE_BASE_URL=https://your-host.example node --test tests/acceptance/artifact.test.mjs tests/acceptance/http.test.mjs
```

The default artifact directory is the repository's `dist/`. An explicit relative `DIST_DIR` is resolved from the command's working directory. These tests never build the application, start a server, install dependencies, deploy, or change application files. Supply an already built static artifact and an already running HTTP(S) site. Missing or unreadable output is a failure of the artifact checks, not a skip. The HTTP suite skips with an explicit reason only when `SITE_BASE_URL` is absent or empty. An invalid URL, network error, timeout, redirect, or HTTP error with a supplied URL is a failure. Use a root URL with no credentials, query, fragment, or path prefix.

## Independent expected outcomes

| Seam | Expected observable result |
| --- | --- |
| Disk landing page | `index.html` contains Spanish document language, a meaningful title, a visible nonempty H1, recognizable Spanish PER/nautical learning content, viewport metadata, and a named navigational link to `/curso/ut-01/`. |
| Disk public sample | `/curso/ut-01/` is represented by `curso/ut-01/index.html` (or the equivalent static `curso/ut-01.html`). It contains Spanish headings and recognizable UT 1 nautical nomenclature, visibly identifies itself as a sample/illustration/incomplete content, and explicitly disclaims official certification or exam validity. |
| Disk static asset | A landing/sample reference to a local image, stylesheet, script, icon, font, audio, video, or downloadable static file resolves to a nonempty file inside the artifact, not a remote URL, inline data URL, or HTML page. At least one such file is required. |
| Disk not-found page | `404.html` or `404/index.html` is a Spanish HTML document with a readable H1 and a recognizable not-found message. This cannot prove an HTTP status. |
| HTTP landing and sample | Anonymous GETs of `/` and `/curso/ut-01/` return HTTP 200 with HTML content, without following redirects, without credentials, and with the same semantic requirements as their artifact counterparts. A 200 login shell is not a valid lesson. |
| HTTP static asset | At least one local static asset referenced by the returned pages delivers HTTP 200, a nonempty body, and a non-HTML content type. |
| HTTP unknown route | An intentionally nonexistent route returns HTTP 404, HTML content, and a readable Spanish custom not-found page. A 200 SPA fallback or redirect fails. |

HTML checks allow wording, layout, heading styling, CSS organization, and asset names to vary. Navigation may use visible text, `aria-label`, `aria-labelledby`, or an image's alternative text for its accessible name. Content hidden with HTML `hidden`, `aria-hidden="true"`, or inline `display:none`/`visibility:hidden` does not satisfy readable content checks. Visible images in the two content pages must have an `alt` attribute; decorative empty alt is allowed. UT 1 content is recognized through multiple nautical terms, not exact sentences. Disclaimer checks accept Spanish variations rather than requiring a literal phrase. No other units, registration UI, question bank, interactive quizzes, exam scoring rules, specific colors/fonts, deployment configuration, or paid services are required.

## Manual review that remains required

- At narrow mobile and wide desktop viewport sizes, read both pages and follow the sample link using a keyboard. Verify no horizontal overflow, readable text, visible keyboard focus, usable targets, and layout adaptation. Viewport metadata alone is only a responsive prerequisite, not proof of responsive rendering.
- Check computed styles, contrast, focus order, meaningful image descriptions, heading hierarchy, and screen-reader behavior. The lightweight HTML checks are not a browser accessibility tree, HTML validator, or a claim of full WCAG compliance. They do not interpret external CSS visibility, generated CSS content, JavaScript changes, or every HTML entity.
- Review the build/deployment configuration to confirm static Astro output and no backend, authentication, database, SSR, analytics service, or paid add-on is introduced. Public static HTML and anonymous GETs support that boundary but cannot prove the absence of hidden infrastructure or tracking code.
- The HTTP 404 assertion is independent of the disk `404.html` assertion. Check the actual intended hosting origin, not just a preview server. Build success alone does not verify hosting, Amplify billing/free eligibility, redeployment, or a stop mechanism.
- Only UT 1 exists in this minimal spike. All theory must remain public if more lessons are added; this suite does not require UT 2 through UT 11 to exist or prove their access policy in advance.

## Reporting rules

Record the exact commands and actual results. A missing build is an expected initial red, not permission to relax assertions. If the execution sandbox fails before Node runs, mark all execution UNVERIFIED and report that prerequisite failure. Never report skipped live checks as HTTP success. Source/configuration review and visual checks remain unverified until actually performed.
