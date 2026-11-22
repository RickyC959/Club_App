import createClient, { type ClientOptions, type Middleware } from 'openapi-fetch';
import type { paths } from './schema';

export type * from './schema';

declare const process: {
  env?: Record<string, string | undefined>;
};

export interface ApiClientOptions extends Omit<ClientOptions, 'baseUrl'> {
  baseUrl?: string;
  getToken?: () => string | null | Promise<string | null>;
}

export function createApiClient(options: ApiClientOptions = {}) {
  const envApiUrl = typeof process !== 'undefined' && process.env ? (process.env.NEXT_PUBLIC_API_URL || process.env.EXPO_PUBLIC_API_URL) : undefined;
  const baseUrl = options.baseUrl || envApiUrl || 'http://localhost:8000/api/v1';

  // In-flight GET request deduplication cache to prevent duplicate network calls
  const inFlightRequests = new Map<string, Promise<Response>>();

  const rawFetch = (options.fetch || (typeof fetch !== 'undefined' ? fetch : undefined)) as typeof fetch | undefined;

  const dedupingFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (!rawFetch) {
      throw new Error('No fetch implementation available in current environment');
    }

    const method = (init?.method || (typeof Request !== 'undefined' && input instanceof Request ? input.method : 'GET')).toUpperCase();

    // Deduplicate only idempotent GET requests
    if (method !== 'GET') {
      return rawFetch(input, init);
    }

    const url = typeof input === 'string'
      ? input
      : (typeof Request !== 'undefined' && input instanceof Request ? input.url : input.toString());
    const headers = init?.headers;
    let authHeader = '';
    if (headers) {
      if (typeof (headers as any).get === 'function') {
        authHeader = (headers as any).get('Authorization') || '';
      } else if (typeof headers === 'object' && 'Authorization' in headers) {
        authHeader = (headers as any)['Authorization'] || '';
      }
    }

    const cacheKey = `${method}:${url}::${authHeader}`;

    if (inFlightRequests.has(cacheKey)) {
      const pending = inFlightRequests.get(cacheKey)!;
      const resp = await pending;
      return resp.clone();
    }

    const execPromise = rawFetch(input, init);
    inFlightRequests.set(cacheKey, execPromise);

    try {
      const resp = await execPromise;
      return resp.clone();
    } finally {
      // Retain briefly (300ms) to coalesce synchronous or render-cascade duplicate requests
      setTimeout(() => {
        inFlightRequests.delete(cacheKey);
      }, 300);
    }
  };

  const client = createClient<paths>({
    baseUrl,
    ...options,
    fetch: dedupingFetch as any,
  });

  if (options.getToken) {
    const authMiddleware: Middleware = {
      async onRequest({ request }) {
        const token = await options.getToken!();
        if (token) {
          request.headers.set('Authorization', `Bearer ${token}`);
        }
        return request;
      },
    };
    client.use(authMiddleware);
  }

  return client;
}

export type ClubHubApiClient = ReturnType<typeof createApiClient>;
