import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render(pathname = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${pathname}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(new URL(pathname, "http://localhost"), {
      headers: { accept: "text/html", host: "localhost" },
    }),
    {
      ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
    },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

function assertContainsAll(value, patterns) {
  for (const pattern of patterns) assert.match(value, pattern);
}

test("server-renders the Zero marketing homepage", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assertContainsAll(html, [
    /ANY API/i,
    /ONE TOOL LAYER/i,
    /Open workbench/i,
    /WorldMonitor operations discovered/i,
    /A workflow with/i,
    /SHIP SOMETHING/i,
  ]);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Your site is taking shape/);
});

test("dashboard shell exposes basic navigation and content landmarks", async () => {
  const html = await (await render("/dashboard")).text();

  assert.match(html, /<main\b/i);
  assert.match(html, /<nav\b[^>]*(?:aria-label|aria-labelledby)=/i);
  assert.match(html, /<h1\b/i);
  assert.match(html, /<(?:button|a)\b[^>]*>[^<]*(?:New project|Add connector)/i);
});

test("page defines the Phase 1 project, connector, and tool workflows", async () => {
  const page = await readFile(new URL("../app/components/Workbench.tsx", import.meta.url), "utf8");

  // Core collections must be first-class destinations, not marketing copy.
  assertContainsAll(page, [
    /Dashboard/,
    /Projects/,
    /Connectors/,
    /Scan/,
    /Tools/,
    /Export/,
    /Monitor/,
  ]);

  // Connector intake: an operable form needs an identity and source URL.
  assertContainsAll(page, [
    /(?:Add connector|Add a source)/i,
    /<form\b/i,
    /(?:Connector name|Name)/i,
    /(?:Source URL|Website URL|Base URL|URL)/i,
    /Website/,
    /REST API/,
    /OpenAPI/,
    /Document/,
  ]);

  // Scan feedback should make progress intelligible and expose useful results.
  assertContainsAll(page, [
    /scanSteps/i,
    /(?:Discover|Crawl|Fetch|Analyze|Inspect)/i,
    /(?:Generate|Detect|Build)/i,
    /(?:complete|Ready|Success)/i,
  ]);

  // The generated tool must be editable, testable, and exportable end to end.
  assertContainsAll(page, [
    /Universal Tool Definition/i,
    /(?:Tool name|Name)/i,
    /Description/i,
    /Input schema/i,
    /(?:saved|Save tool|Save changes)/i,
    /(?:TestConsole|Tool Testing)/i,
    /(?:input|Request)/i,
    /(?:result|Response|Output)/i,
    /Export center/i,
    /MCP/,
    /OpenAI/,
    /JSON Schema/,
  ]);
});

test("metadata remains product-specific", async () => {
  const [layout, packageJson] = await Promise.all([
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
  ]);

  assert.match(layout, /(?:generateMetadata|metadata)/);
  assert.match(layout, /AI Connector Hub/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
});

test("WorldMonitor OpenAPI importer converts operations without persisting credentials", async () => {
  const [page, importer] = await Promise.all([
    readFile(new URL("../app/components/Workbench.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/openapi-to-mcp.ts", import.meta.url), "utf8"),
  ]);

  assertContainsAll(page, [
    /https:\/\/www\.worldmonitor\.app\/openapi\.json/,
    /Import WorldMonitor API/,
    /memory only/i,
  ]);
  assertContainsAll(importer, [
    /X-WorldMonitor-Key/,
    /OpenAPI imports must use HTTPS/,
    /HTTP_METHODS/,
    /buildInputSchema/,
    /buildOutputSchema/,
    /resolveSchema/,
  ]);
  assert.doesNotMatch(page, /localStorage|sessionStorage|document\.cookie/);
});
