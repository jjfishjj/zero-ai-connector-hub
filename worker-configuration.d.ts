declare interface Fetcher {
  fetch(request: Request): Promise<Response>;
}

declare interface D1Database {
  readonly __d1DatabaseBrand?: "D1Database";
}

declare module "cloudflare:workers" {
  export const env: {
    DB?: D1Database;
  };
}
