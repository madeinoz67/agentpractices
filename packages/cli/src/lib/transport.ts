// author: Stephen Eaton
import { ConfigError, NetworkError } from './errors';

export interface Transport {
  get(url: string, opts?: { maxBytes?: number }): Promise<string>;
}

export interface TransportOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  maxBytes?: number;
  quiet?: boolean;
}

const PROTOCOLS = new Set(['http:', 'https:', 'file:']);

/** Never echo a URL's userinfo into stderr: it can carry a secret. */
function redact(url: URL): string {
  const copy = new URL(url.href);
  copy.username = '';
  copy.password = '';
  return copy.href;
}

/** An absolute md_url keeps its path but moves onto the catalogue's origin; a relative one resolves against it. */
export function resolvePracticeUrl(mdUrl: string, catalogUrl: string): string {
  const base = new URL(catalogUrl);
  let url: URL;
  try {
    url = new URL(mdUrl, base);
  } catch {
    throw new ConfigError(`invalid md_url ${JSON.stringify(mdUrl)}`);
  }
  if (!PROTOCOLS.has(url.protocol)) throw new ConfigError(`md_url ${mdUrl} must be http(s) or file`);
  if (url.username || url.password) throw new ConfigError('md_url must not carry credentials');
  if (url.origin !== base.origin) return new URL(url.pathname + url.search, base).href;
  return url.href;
}

async function withTimeout<T>(promise: Promise<T>, ms: number, url: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new NetworkError(`cannot reach ${url}: timed out after ${ms}ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function readCapped(res: Response, cap: number, url: string): Promise<string> {
  const declared = res.headers.get('content-length');
  if (declared && Number(declared) > cap) throw new NetworkError(`${url}: response is larger than ${cap} bytes`);
  if (!res.body) return '';
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let out = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > cap) {
      await reader.cancel();
      throw new NetworkError(`${url}: response is larger than ${cap} bytes`);
    }
    out += decoder.decode(value, { stream: true });
  }
  out += decoder.decode();
  return out;
}

/** Same-origin fetch with manual redirects, a timeout and a response-size cap. */
export function createTransport(baseUrl: string, opts: TransportOptions = {}): Transport {
  const base = new URL(baseUrl);
  const timeoutMs = opts.timeoutMs ?? 30_000;
  const fetchImpl = opts.fetchImpl ?? fetch;
  const defaultMax = opts.maxBytes ?? 5 * 1024 * 1024;
  const quiet = opts.quiet ?? false;

  return {
    async get(url, callOpts = {}) {
      let current = new URL(url);
      const cap = callOpts.maxBytes ?? defaultMax;
      for (let hop = 0; hop < 4; hop++) {
        if (!PROTOCOLS.has(current.protocol)) throw new NetworkError(`refusing ${current.href}: unsupported scheme`);
        if (current.username || current.password) throw new NetworkError(`refusing ${redact(current)}: credentials are not allowed`);
        if (current.origin !== base.origin) throw new NetworkError(`refusing ${current.href}: outside ${base.origin}`);
        if (!quiet) process.stderr.write(`agentpractices: fetching ${current.host || 'file'}${current.pathname}\n`);

        let res: Response;
        try {
          res = await withTimeout(
            fetchImpl(current.href, { redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) }),
            timeoutMs,
            current.href,
          );
        } catch (e) {
          if (e instanceof NetworkError) throw e;
          throw new NetworkError(`cannot reach ${current.href}: ${(e as Error).message}`);
        }

        if (res.status >= 300 && res.status < 400) {
          const location = res.headers.get('location');
          if (!location) throw new NetworkError(`cannot reach ${current.href}: HTTP ${res.status} without a Location header`);
          try {
            current = new URL(location, current);
          } catch {
            throw new NetworkError(`cannot reach ${current.href}: invalid redirect ${location}`);
          }
          continue;
        }
        if (!res.ok) throw new NetworkError(`cannot reach ${current.href}: HTTP ${res.status}`);
        try {
          return await readCapped(res, cap, current.href);
        } catch (e) {
          if (e instanceof NetworkError) throw e;
          throw new NetworkError(`cannot read ${current.href}: ${(e as Error).message}`);
        }
      }
      throw new NetworkError(`cannot reach ${url}: too many redirects`);
    },
  };
}
