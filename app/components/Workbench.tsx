"use client";

import { FormEvent, useMemo, useState } from "react";
import { importOpenApi } from "../lib/openapi-to-mcp";
import styles from "./Workbench.module.css";

type View = "Dashboard" | "Projects" | "Connectors" | "Scan" | "Tools" | "Test" | "Export" | "Monitor";
type ConnectorType = "Website" | "REST API" | "OpenAPI" | "Document";
type Project = { id: number; name: string; description: string; created: string };
type Connector = { id: number; name: string; type: ConnectorType; source: string; status: "Ready" | "Draft" };
type Tool = { id: number; name: string; description: string; kind: string; inputSchema: string; outputSchema: string; version: string; invocation?: { baseUrl: string; method: string; path: string; authHeader: string } };

const WORLDMONITOR_OPENAPI = "https://www.worldmonitor.app/openapi.json";

const views: { name: View; icon: string }[] = [
  { name: "Dashboard", icon: "⌂" }, { name: "Projects", icon: "□" }, { name: "Connectors", icon: "◇" },
  { name: "Scan", icon: "◎" }, { name: "Tools", icon: "⌘" }, { name: "Test", icon: "▷" },
  { name: "Export", icon: "⇧" }, { name: "Monitor", icon: "∿" },
];
const connectorHints: Record<ConnectorType, { label: string; placeholder: string }> = {
  Website: { label: "Website URL", placeholder: "https://company.com" },
  "REST API": { label: "Base URL", placeholder: "https://api.company.com/v1" },
  OpenAPI: { label: "Specification URL", placeholder: "https://api.company.com/openapi.json" },
  Document: { label: "Document name or URL", placeholder: "handbook.md or https://…/guide.pdf" },
};
const scanSteps = ["Source intake", "Parse content", "Detect capabilities", "Generate schemas", "Build tools"];

const initialProjects: Project[] = [
  { id: 1, name: "AI GrowthOS", description: "Public website and product API", created: "Today" },
  { id: 2, name: "Support knowledge", description: "Help center articles and PDFs", created: "Yesterday" },
];
const initialConnectors: Connector[] = [
  { id: 1, name: "GrowthOS Website", type: "Website", source: "https://growthos.example", status: "Ready" },
  { id: 2, name: "Product API", type: "OpenAPI", source: "https://api.example/openapi.json", status: "Ready" },
  { id: 3, name: "Support handbook", type: "Document", source: "handbook.md", status: "Draft" },
];
const initialTools: Tool[] = [
  { id: 1, name: "search_product", description: "Search products by keyword and category.", kind: "Search", inputSchema: '{\n  "type": "object",\n  "properties": { "keyword": { "type": "string" } },\n  "required": ["keyword"]\n}', outputSchema: '{\n  "type": "object",\n  "properties": { "items": { "type": "array" } }\n}', version: "1.0.0" },
  { id: 2, name: "search_faq", description: "Find answers in the support knowledge base.", kind: "FAQ", inputSchema: '{ "type": "object", "properties": { "query": { "type": "string" } } }', outputSchema: '{ "type": "object", "properties": { "answer": { "type": "string" } } }', version: "1.0.0" },
  { id: 3, name: "read_article", description: "Read an article from its URL.", kind: "Article", inputSchema: '{ "type": "object", "properties": { "url": { "type": "string" } } }', outputSchema: '{ "type": "object", "properties": { "content": { "type": "string" } } }', version: "1.0.0" },
];

export default function Workbench() {
  const [view, setView] = useState<View>("Dashboard");
  const [projects, setProjects] = useState(initialProjects);
  const [connectors, setConnectors] = useState(initialConnectors);
  const [tools, setTools] = useState(initialTools);
  const [projectModal, setProjectModal] = useState(false);
  const [notice, setNotice] = useState("Local demo — changes stay in this browser session.");
  const [scanStep, setScanStep] = useState(0);
  const [scanRunning, setScanRunning] = useState(false);
  const [logs, setLogs] = useState<string[]>(["Ready to scan a connector."]);
  const [selectedTool, setSelectedTool] = useState(1);
  const [testInput, setTestInput] = useState('{ "keyword": "AI" }');
  const [testResult, setTestResult] = useState("");
  const [testing, setTesting] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [importing, setImporting] = useState(false);
  const [exportType, setExportType] = useState<"MCP" | "OpenAI Tool" | "JSON Schema">("MCP");

  const activeTool = tools.find((tool) => tool.id === selectedTool) ?? tools[0];
  const exportCode = useMemo(() => buildExport(activeTool, exportType, tools), [activeTool, exportType, tools]);

  function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    if (!name) return;
    setProjects((items) => [{ id: Date.now(), name, description: String(data.get("description") ?? ""), created: "Just now" }, ...items]);
    setProjectModal(false); setNotice(`Project “${name}” created locally.`);
  }

  function createConnector(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const type = String(data.get("type")) as ConnectorType;
    const source = String(data.get("source") ?? "").trim();
    const name = String(data.get("name") ?? "").trim();
    if (!source || !name) return;
    setConnectors((items) => [{ id: Date.now(), type, source, name, status: "Draft" }, ...items]);
    setNotice(`${type} connector added as a draft.`); event.currentTarget.reset();
  }

  async function importWorldMonitor() {
    if (importing) return;
    setImporting(true);
    setNotice("Reading the official WorldMonitor OpenAPI document…");
    try {
      const imported = await importOpenApi(WORLDMONITOR_OPENAPI);
      const converted: Tool[] = imported.tools.map((tool, index) => ({
        id: 10_000 + index,
        name: tool.name,
        description: tool.description,
        kind: tool.kind,
        inputSchema: JSON.stringify(tool.inputSchema, null, 2),
        outputSchema: JSON.stringify(tool.outputSchema, null, 2),
        version: tool.version,
        invocation: tool.invocation,
      }));
      setTools(converted);
      setSelectedTool(converted[0].id);
      setConnectors((items) => [{ id: Date.now(), name: imported.title, type: "OpenAPI", source: WORLDMONITOR_OPENAPI, status: "Ready" }, ...items.filter((item) => item.source !== WORLDMONITOR_OPENAPI)]);
      setLogs([
        `✓ Downloaded ${imported.title} ${imported.version}`,
        `✓ Detected ${converted.length} HTTP operations`,
        "✓ Resolved request and response JSON Schemas",
        "✓ Generated Universal Tool Definitions",
        "✓ MCP bundle is ready in Export Center",
      ]);
      setScanStep(scanSteps.length);
      setNotice(`${converted.length} WorldMonitor API operations converted to MCP tools.`);
      setView("Tools");
    } catch (error) {
      setNotice(error instanceof Error ? `Import failed: ${error.message}` : "OpenAPI import failed.");
    } finally {
      setImporting(false);
    }
  }

  function runScan() {
    if (scanRunning) return;
    setScanRunning(true); setScanStep(0); setLogs(["Source accepted. Starting deterministic demo scan…"]);
    scanSteps.forEach((step, index) => window.setTimeout(() => {
      setScanStep(index + 1); setLogs((items) => [...items, `✓ ${step} complete`]);
      if (index === scanSteps.length - 1) { setScanRunning(false); setNotice("Demo scan complete — 3 suggested tools are ready to review."); }
    }, 550 * (index + 1)));
  }

  function updateTool(field: keyof Tool, value: string) {
    setTools((items) => items.map((tool) => tool.id === selectedTool ? { ...tool, [field]: value } : tool));
  }

  async function runTest() {
    setTesting(true); setTestResult("");
    try {
      const input = JSON.parse(testInput) as Record<string, unknown>;
      if (activeTool.invocation) {
        if (activeTool.invocation.method !== "GET") throw new Error("Live execution is currently limited to safe GET operations.");
        const target = new URL(activeTool.invocation.path, activeTool.invocation.baseUrl);
        for (const [key, value] of Object.entries(input)) if (value !== undefined && value !== null) target.searchParams.set(key, String(value));
        const response = await fetch(target, { headers: apiKey ? { [activeTool.invocation.authHeader]: apiKey } : {} });
        const body = await response.json().catch(() => ({ error: "Response was not JSON." }));
        setTestResult(JSON.stringify({ ok: response.ok, status: response.status, live: true, data: body }, null, 2));
      } else {
        setTestResult(JSON.stringify({ ok: true, simulated: true, tool: activeTool.name, input, data: [{ title: "AI connector patterns", url: "https://example.com/articles/connectors" }], latency_ms: 84 }, null, 2));
      }
    } catch (error) {
      setTestResult(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : "Request failed." }, null, 2));
    } finally {
      setTesting(false);
    }
  }

  async function copyExport() {
    await navigator.clipboard?.writeText(exportCode); setNotice(`${exportType} definition copied.`);
  }

  function downloadExport() {
    const url = URL.createObjectURL(new Blob([exportCode], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = `${activeTool.name}-${exportType.toLowerCase().replaceAll(" ", "-")}.json`; link.click(); URL.revokeObjectURL(url);
    setNotice(`${exportType} definition downloaded.`);
  }

  return <main className={styles.shell} id="main-content">
    <aside className={styles.sidebar}>
      <div className={styles.brand}><span>AI</span><div><strong>Connector Hub</strong><small>Universal tool workbench</small></div></div>
      <nav aria-label="Workspace navigation">{views.map((item) => <button key={item.name} aria-current={view === item.name ? "page" : undefined} className={view === item.name ? styles.activeNav : ""} onClick={() => setView(item.name)}><span aria-hidden="true">{item.icon}</span>{item.name}</button>)}</nav>
      <div className={styles.scope}><span className={styles.dot} /><div><strong>Phase 1 MVP</strong><small>Local prototype mode</small></div></div>
    </aside>
    <section className={styles.workspace}>
      <header className={styles.topbar}><div><p>Integration OS / {view}</p><h1>AI Connector Hub</h1></div><button className={styles.primary} onClick={() => setProjectModal(true)}>＋ New project</button></header>
      <div className={styles.notice} role="status"><span>i</span>{notice}</div>
      {view === "Dashboard" && <Dashboard projects={projects} connectors={connectors} tools={tools} go={setView} />}
      {view === "Projects" && <Projects projects={projects} create={() => setProjectModal(true)} />}
      {view === "Connectors" && <Connectors connectors={connectors} onCreate={createConnector} importWorldMonitor={importWorldMonitor} importing={importing} />}
      {view === "Scan" && <Scan step={scanStep} running={scanRunning} logs={logs} run={runScan} />}
      {view === "Tools" && <Tools tools={tools} selected={selectedTool} select={setSelectedTool} active={activeTool} update={updateTool} />}
      {view === "Test" && <TestConsole tool={activeTool} input={testInput} setInput={setTestInput} apiKey={apiKey} setApiKey={setApiKey} result={testResult} running={testing} run={runTest} />}
      {view === "Export" && <ExportPanel type={exportType} setType={setExportType} code={exportCode} copy={copyExport} download={downloadExport} />}
      {view === "Monitor" && <Monitor />}
    </section>
    {projectModal && <div className={styles.backdrop} role="presentation" onMouseDown={() => setProjectModal(false)}><form className={styles.modal} onSubmit={createProject} onMouseDown={(e) => e.stopPropagation()}><div className={styles.modalHead}><div><p>Projects</p><h2>Create project</h2></div><button type="button" aria-label="Close" onClick={() => setProjectModal(false)}>×</button></div><label>Project name<input name="name" autoFocus required placeholder="e.g. Customer portal" /></label><label>Description<textarea name="description" rows={3} placeholder="What sources will this project connect?" /></label><label>Workspace<select name="workspace"><option>Personal</option><option>Product team</option></select></label><div className={styles.actions}><button type="button" onClick={() => setProjectModal(false)}>Cancel</button><button className={styles.primary}>Create project</button></div></form></div>}
  </main>;
}

function SectionHead({ eyebrow, title, copy, action }: { eyebrow: string; title: string; copy: string; action?: React.ReactNode }) { return <div className={styles.sectionHead}><div><p>{eyebrow}</p><h2>{title}</h2><span>{copy}</span></div>{action}</div>; }
function Dashboard({ projects, connectors, tools, go }: { projects: Project[]; connectors: Connector[]; tools: Tool[]; go: (v: View) => void }) {
  const kpis = [[projects.length, "Projects", "+1 this week"], [connectors.length, "Connectors", `${connectors.filter(c => c.status === "Ready").length} ready`], [tools.length, "Generated tools", "3 MVP kinds"], [1284, "AI calls", "simulated usage"]];
  return <div className={styles.content}><SectionHead eyebrow="Universal connector workbench" title="Good morning, Builder." copy="Turn Website, REST API, OpenAPI, or Documents into portable AI tool definitions." action={<button className={styles.primary} onClick={() => go("Connectors")}>Add connector</button>} /><div className={styles.kpis}>{kpis.map(([value, label, meta]) => <article key={String(label)}><span>{label}</span><strong>{value}</strong><small>{meta}</small></article>)}</div><div className={styles.twoCol}><article className={styles.panel}><PanelHead title="Recent projects" meta="View all" /><div className={styles.rows}>{projects.slice(0, 4).map(p => <div key={p.id}><span className={styles.avatar}>{p.name.slice(0, 2).toUpperCase()}</span><div><strong>{p.name}</strong><small>{p.description}</small></div><em>{p.created}</em></div>)}</div></article><article className={styles.panel}><PanelHead title="MVP pipeline" meta="5 stages" /><div className={styles.pipeline}>{scanSteps.map((s, i) => <div key={s}><span>{i + 1}</span><strong>{s}</strong><small>{i < 3 ? "Ready" : "Review"}</small></div>)}</div></article></div><p style={{ marginTop: 20, color: "#657083", fontSize: 12 }}><strong>Connector Engine</strong> and <strong>Universal Tool Definition</strong> are included in Phase 1. <strong>Authentication Center</strong>, <strong>Plugin Marketplace</strong>, and broader <strong>V1 milestones</strong> remain roadmap items.</p></div>;
}
function Projects({ projects, create }: { projects: Project[]; create: () => void }) { return <div className={styles.content}><SectionHead eyebrow="Projects" title="Organize sources by outcome." copy="Each project keeps its connectors and generated tools together." action={<button className={styles.primary} onClick={create}>＋ Create project</button>} /><div className={styles.cardGrid}>{projects.map(p => <article className={styles.projectCard} key={p.id}><span className={styles.avatar}>{p.name.slice(0, 2).toUpperCase()}</span><h3>{p.name}</h3><p>{p.description || "No description yet."}</p><div><small>{p.created}</small><strong>Open →</strong></div></article>)}</div></div>; }
function Connectors({ connectors, onCreate, importWorldMonitor, importing }: { connectors: Connector[]; onCreate: (e: FormEvent<HTMLFormElement>) => void; importWorldMonitor: () => void; importing: boolean }) {
  const [type, setType] = useState<ConnectorType>("Website");
  return <div className={styles.content}><SectionHead eyebrow="Connector Engine" title="Add a source." copy="Import a live OpenAPI contract and turn every operation into a portable MCP tool." action={<button className={styles.primary} disabled={importing} onClick={importWorldMonitor}>{importing ? "Importing…" : "Import WorldMonitor API"}</button>} /><div className={styles.sourceCallout}><strong>WorldMonitor official source</strong><span>{WORLDMONITOR_OPENAPI}</span><small>The specification is fetched directly in your browser. No WorldMonitor source code or API key is copied into Zero.</small></div><div className={styles.twoCol}><form className={styles.panelForm} onSubmit={onCreate}><PanelHead title="New connector" meta="Local draft" /><div className={styles.typeGrid}>{(Object.keys(connectorHints) as ConnectorType[]).map(t => <button type="button" className={type === t ? styles.selectedType : ""} onClick={() => setType(t)} key={t}>{t}</button>)}</div><input type="hidden" name="type" value={type} /><label>Connector name<input required name="name" placeholder={`${type} connector`} /></label><label>{connectorHints[type].label}<input required name="source" placeholder={connectorHints[type].placeholder} /></label><label>Authentication<select name="auth"><option>None</option><option>API Key</option><option>Bearer token</option><option>Basic auth</option></select></label><button className={styles.primary}>Save connector</button></form><article className={styles.panel}><PanelHead title="Connected sources" meta={`${connectors.length} total`} /><div className={styles.connectorList}>{connectors.map(c => <div key={c.id}><span className={styles.connectorIcon}>{c.type.slice(0, 1)}</span><div><strong>{c.name}</strong><small>{c.type} · {c.source}</small></div><em className={c.status === "Ready" ? styles.ready : styles.draft}>{c.status}</em></div>)}</div></article></div></div>;
}
function Scan({ step, running, logs, run }: { step: number; running: boolean; logs: string[]; run: () => void }) { return <div className={styles.content}><SectionHead eyebrow="AI Discovery" title="Scan and understand a source." copy="A deterministic demo of the intended pipeline. No remote crawl or AI request is made." action={<button className={styles.primary} disabled={running} onClick={run}>{running ? "Scanning…" : "Run demo scan"}</button>} /><div className={styles.scanSteps}>{scanSteps.map((s, i) => <div className={step > i ? styles.complete : step === i && running ? styles.current : ""} key={s}><span>{step > i ? "✓" : i + 1}</span><strong>{s}</strong></div>)}</div><article className={`${styles.panel} ${styles.logs}`}><PanelHead title="Scan logs" meta={running ? "Live demo" : "Idle"} /><pre>{logs.join("\n")}</pre></article></div>; }
function Tools({ tools, selected, select, active, update }: { tools: Tool[]; selected: number; select: (id: number) => void; active: Tool; update: (f: keyof Tool, v: string) => void }) { return <div className={styles.content}><SectionHead eyebrow="Universal Tool Definition" title="Review generated tools." copy="Edit the canonical contract before testing or exporting it." /><div className={styles.toolLayout}><div className={styles.toolList}>{tools.map(t => <button className={selected === t.id ? styles.activeTool : ""} onClick={() => select(t.id)} key={t.id}><span>{t.kind}</span><strong>{t.name}</strong><small>v{t.version}</small></button>)}</div><div className={styles.editor}><label>Tool name<input value={active.name} onChange={e => update("name", e.target.value)} /></label><label>Description<textarea rows={2} value={active.description} onChange={e => update("description", e.target.value)} /></label><div className={styles.schemaGrid}><label>Input schema<textarea rows={12} value={active.inputSchema} onChange={e => update("inputSchema", e.target.value)} /></label><label>Output schema<textarea rows={12} value={active.outputSchema} onChange={e => update("outputSchema", e.target.value)} /></label></div><div className={styles.saved}>✓ Changes are saved in local React state</div></div></div></div>; }
function TestConsole({ tool, input, setInput, apiKey, setApiKey, result, running, run }: { tool: Tool; input: string; setInput: (v: string) => void; apiKey: string; setApiKey: (v: string) => void; result: string; running: boolean; run: () => void }) { return <div className={styles.content}><SectionHead eyebrow="Tool Testing" title={tool.invocation ? "Execute a WorldMonitor API tool." : "Run a safe simulated request."} copy={tool.invocation ? `${tool.invocation.method} ${tool.invocation.baseUrl}${tool.invocation.path}` : "Postman-style feedback without calling an external source."} action={<button className={styles.primary} disabled={running} onClick={run}>{running ? "Running…" : "▷ Run test"}</button>} />{tool.invocation && <label className={styles.secretField}>WorldMonitor API key (memory only)<input type="password" value={apiKey} onChange={e => setApiKey(e.target.value)} autoComplete="off" placeholder="wm_…" /><small>Sent only to api.worldmonitor.app as {tool.invocation.authHeader}. Never persisted.</small></label>}<div className={styles.consoleGrid}><article className={styles.codePanel}><PanelHead title={`${tool.name} input`} meta="JSON" /><textarea value={input} onChange={e => setInput(e.target.value)} spellCheck={false} /></article><article className={styles.codePanel}><PanelHead title="Output" meta={result ? (tool.invocation ? "Live response" : "Simulated response") : "Waiting"} /><pre>{running ? "Executing request…" : result || "Run the tool to see structured output."}</pre></article></div></div>; }
function ExportPanel({ type, setType, code, copy, download }: { type: "MCP" | "OpenAI Tool" | "JSON Schema"; setType: (v: "MCP" | "OpenAI Tool" | "JSON Schema") => void; code: string; copy: () => void; download: () => void }) { return <div className={styles.content}><SectionHead eyebrow="Export Center" title="Ship one contract three ways." copy="Generate portable Phase 1 definitions from the current Universal Tool Definition." /><div className={styles.exportTabs}>{(["MCP", "OpenAI Tool", "JSON Schema"] as const).map(t => <button className={type === t ? styles.selectedType : ""} onClick={() => setType(t)} key={t}>{t}</button>)}</div><article className={styles.codePanel}><PanelHead title={`${type} preview`} meta="Generated locally" /><pre>{code}</pre><div className={styles.actions}><button onClick={copy}>Copy</button><button className={styles.primary} onClick={download}>Download JSON</button></div></article></div>; }
function Monitor() { return <div className={styles.content}><SectionHead eyebrow="Monitor Center" title="Know what needs attention." copy="Representative local demo metrics; production telemetry is not connected." /><div className={styles.kpis}>{[["99.2%", "Success rate", "Demo"], ["184 ms", "Median latency", "Simulated"], ["12", "Runs today", "Local"], ["0", "Errors", "Last 24h"]].map(([v,l,m]) => <article key={l}><span>{l}</span><strong>{v}</strong><small>{m}</small></article>)}</div><article className={styles.panel}><PanelHead title="Recent activity" meta="Prototype data" /><div className={styles.activity}>{["search_product completed", "MCP definition generated", "Product API connector scanned", "search_faq contract updated"].map((x,i) => <div key={x}><span className={styles.dot}/><strong>{x}</strong><small>{["2m", "18m", "1h", "3h"][i]}</small></div>)}</div></article></div>; }
function PanelHead({ title, meta }: { title: string; meta: string }) { return <div className={styles.panelHead}><strong>{title}</strong><span>{meta}</span></div>; }
function buildExport(tool: Tool, type: "MCP" | "OpenAI Tool" | "JSON Schema", allTools: Tool[]) {
  const input = safeJson(tool.inputSchema); const output = safeJson(tool.outputSchema);
  if (type === "MCP") return JSON.stringify({ name: "zero-openapi-mcp", version: tool.version, source: allTools[0]?.invocation?.baseUrl ?? "local", tools: allTools.map(item => ({ name: item.name, description: item.description, inputSchema: safeJson(item.inputSchema), ...(item.invocation ? { "x-invocation": item.invocation } : {}) })) }, null, 2);
  if (type === "OpenAI Tool") return JSON.stringify({ type: "function", function: { name: tool.name, description: tool.description, parameters: input } }, null, 2);
  return JSON.stringify({ $schema: "https://json-schema.org/draft/2020-12/schema", title: tool.name, description: tool.description, input, output }, null, 2);
}
function safeJson(value: string): unknown { try { return JSON.parse(value); } catch { return { error: "Schema is not valid JSON", raw: value }; } }
