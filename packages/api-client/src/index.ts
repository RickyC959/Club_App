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

  const client = createClient<paths>({
    baseUrl,
    ...options,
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
