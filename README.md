# Zero — AI Connector Hub MVP

An interactive Phase 1 product prototype for turning websites, REST APIs,
OpenAPI documents, and files into reviewable Universal Tool Definitions.

The current build includes:

- dashboard, project, connector, tool, export, and monitor views
- project creation and connector intake for the four MVP source types
- a deterministic scan simulation with visible stages and logs
- editable Universal Tool Definition fields
- a local test-console simulation with structured output
- MCP, OpenAI Tool, and JSON Schema previews

This repository is a front-end MVP. It does **not** crawl remote systems, call
an AI provider, persist secrets, or execute generated tools yet. Those actions
need a server-side job runner, durable storage, SSRF controls, audit logging, and
an opaque secret store before production use.

## Commands

```bash
npm run dev
npm run build
npm run build:pages
npm run typecheck
npm run lint
npm test
```

Node.js 22.13 or newer is required. CI runs the same locked dependency install,
type check, lint, build, and rendered HTML checks on every pull request.

## GitHub Pages

`npm run build:pages` creates a standalone static build in `pages-dist/`.
The `Deploy GitHub Pages` workflow publishes it whenever `main` is pushed.
In the repository settings, Pages must use **GitHub Actions** as its source.

## Main Files

- `app/page.tsx`: interactive MVP application shell and workflows
- `app/globals.css`: responsive visual system
- `app/layout.tsx`: product metadata and social preview wiring
- `public/og.png`: generated social preview image
- `tests/rendered-html.test.mjs`: render and cleanup checks
