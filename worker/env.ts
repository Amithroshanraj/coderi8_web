/** Minimal types for the bindings declared in wrangler.toml. */
export interface D1Like {
  prepare(query: string): { bind(...values: unknown[]): { run(): Promise<unknown> } };
  exec(query: string): Promise<unknown>;
}

export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  DB: D1Like;
}
