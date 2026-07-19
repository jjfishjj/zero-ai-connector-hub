export type JsonSchema = Record<string, unknown>;

type OpenApiOperation = {
  operationId?: string;
  summary?: string;
  description?: string;
  tags?: string[];
  parameters?: Array<Record<string, unknown>>;
  requestBody?: Record<string, unknown>;
  responses?: Record<string, Record<string, unknown>>;
};

type OpenApiDocument = {
  openapi?: string;
  swagger?: string;
  info?: { title?: string; version?: string };
  servers?: Array<{ url?: string }>;
  paths?: Record<string, Record<string, OpenApiOperation | unknown>>;
  components?: { schemas?: Record<string, JsonSchema> };
};

export type ImportedTool = {
  name: string;
  description: string;
  kind: string;
  inputSchema: JsonSchema;
  outputSchema: JsonSchema;
  version: string;
  invocation: {
    baseUrl: string;
    method: string;
    path: string;
    authHeader: string;
  };
};

export type OpenApiImport = {
  title: string;
  version: string;
  baseUrl: string;
  tools: ImportedTool[];
};

const HTTP_METHODS = new Set(["get", "post", "put", "patch", "delete"]);

export async function importOpenApi(url: string): Promise<OpenApiImport> {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:") throw new Error("OpenAPI imports must use HTTPS.");

  const response = await fetch(parsed, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`OpenAPI request failed with HTTP ${response.status}.`);
  const document = await response.json() as OpenApiDocument;
  if ((!document.openapi && !document.swagger) || !document.paths) {
    throw new Error("The response is not an OpenAPI document.");
  }

  const baseUrl = document.servers?.[0]?.url ?? parsed.origin;
  const tools: ImportedTool[] = [];
  for (const [path, pathItem] of Object.entries(document.paths)) {
    for (const [method, candidate] of Object.entries(pathItem)) {
      if (!HTTP_METHODS.has(method) || !isRecord(candidate)) continue;
      const operation = candidate as OpenApiOperation;
      tools.push({
        name: normalizeName(operation.operationId ?? `${method}_${path}`),
        description: operation.summary ?? operation.description ?? `${method.toUpperCase()} ${path}`,
        kind: operation.tags?.[0]?.replace(/Service$/, "") ?? "API",
        inputSchema: buildInputSchema(operation, document),
        outputSchema: buildOutputSchema(operation, document),
        version: document.info?.version ?? "1.0.0",
        invocation: {
          baseUrl,
          method: method.toUpperCase(),
          path,
          authHeader: "X-WorldMonitor-Key",
        },
      });
    }
  }

  if (!tools.length) throw new Error("No supported HTTP operations were found.");
  return {
    title: document.info?.title ?? "Imported API",
    version: document.info?.version ?? "1.0.0",
    baseUrl,
    tools,
  };
}

function buildInputSchema(operation: OpenApiOperation, document: OpenApiDocument): JsonSchema {
  const properties: Record<string, unknown> = {};
  const required: string[] = [];
  for (const parameter of operation.parameters ?? []) {
    const name = typeof parameter.name === "string" ? parameter.name : "parameter";
    const schema = isRecord(parameter.schema) ? resolveSchema(parameter.schema, document) : { type: "string" };
    properties[name] = {
      ...schema,
      description: typeof parameter.description === "string" ? parameter.description : undefined,
      "x-location": parameter.in,
    };
    if (parameter.required === true) required.push(name);
  }

  const bodySchema = getContentSchema(operation.requestBody, document);
  if (bodySchema) {
    properties.body = bodySchema;
    if (operation.requestBody?.required === true) required.push("body");
  }

  return {
    type: "object",
    properties,
    ...(required.length ? { required } : {}),
    additionalProperties: false,
  };
}

function buildOutputSchema(operation: OpenApiOperation, document: OpenApiDocument): JsonSchema {
  const response = operation.responses?.["200"] ?? operation.responses?.["201"] ?? operation.responses?.default;
  return getContentSchema(response, document) ?? { type: "object", additionalProperties: true };
}

function getContentSchema(value: Record<string, unknown> | undefined, document: OpenApiDocument): JsonSchema | undefined {
  if (!value || !isRecord(value.content)) return undefined;
  const json = value.content["application/json"];
  if (!isRecord(json) || !isRecord(json.schema)) return undefined;
  return resolveSchema(json.schema, document);
}

function resolveSchema(schema: JsonSchema, document: OpenApiDocument, seen = new Set<string>()): JsonSchema {
  if (typeof schema.$ref === "string") {
    const ref = schema.$ref;
    if (seen.has(ref)) return { type: "object", description: `Recursive reference ${ref}` };
    const prefix = "#/components/schemas/";
    if (!ref.startsWith(prefix)) return { ...schema };
    const target = document.components?.schemas?.[ref.slice(prefix.length)];
    if (!target) return { ...schema };
    return resolveSchema(target, document, new Set(seen).add(ref));
  }
  const result: JsonSchema = { ...schema };
  if (isRecord(schema.properties)) {
    result.properties = Object.fromEntries(Object.entries(schema.properties).map(([key, value]) => [
      key,
      isRecord(value) ? resolveSchema(value, document, seen) : value,
    ]));
  }
  if (isRecord(schema.items)) result.items = resolveSchema(schema.items, document, seen);
  for (const keyword of ["allOf", "anyOf", "oneOf"] as const) {
    if (Array.isArray(schema[keyword])) {
      result[keyword] = (schema[keyword] as unknown[]).map((value) => isRecord(value) ? resolveSchema(value, document, seen) : value);
    }
  }
  return result;
}

function normalizeName(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase()
    .slice(0, 64) || "api_operation";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
