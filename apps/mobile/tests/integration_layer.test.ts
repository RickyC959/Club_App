import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import { createApiClient } from '@clubhub/api-client';

// ============================================================================
// LAYER 2: BEGINNING-TO-MIDDLE TESTS (INTEGRATION) - MOBILE CLIENT & INTERCEPTORS
// ============================================================================

describe('Layer 2: Mobile Network & Interceptor Integration', () => {
  let mockFetchCallCount = 0;
  let lastCapturedHeaders: any = null;

  const mockFetch = async (input: any, init?: any): Promise<Response> => {
    mockFetchCallCount++;
    if (typeof Request !== 'undefined' && input instanceof Request) {
      lastCapturedHeaders = input.headers;
    } else {
      lastCapturedHeaders = init?.headers;
    }
    const bodyText = JSON.stringify([{ id: 'ev_1', title: 'Deduplicated Event' }]);
    return new Response(bodyText, {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  beforeEach(() => {
    mockFetchCallCount = 0;
    lastCapturedHeaders = null;
  });

  // Prevents mobile client from sending unauthenticated requests after user signs in
  it('transparently injects Bearer authorization token into HTTP headers on authenticated requests', async () => {
    let currentToken: string | null = 'test_signed_jwt_token_mobile';

    const client = createApiClient({
      baseUrl: 'http://localhost:8000/api/v1',
      getToken: async () => currentToken,
      fetch: mockFetch as any,
    });

    await client.GET('/hubs', {});
    assert.strictEqual(mockFetchCallCount, 1);
    const authHeader = lastCapturedHeaders?.get?.('Authorization') || lastCapturedHeaders?.['Authorization'];
    assert.strictEqual(authHeader, 'Bearer test_signed_jwt_token_mobile');
  });

  // Prevents leaked auth tokens from persisting in headers after user logs out
  it('omits Authorization header when token is null or cleared', async () => {
    const client = createApiClient({
      baseUrl: 'http://localhost:8000/api/v1',
      getToken: async () => null,
      fetch: mockFetch as any,
    });

    await client.GET('/hubs', {});
    assert.strictEqual(mockFetchCallCount, 1);
    const authHeader = lastCapturedHeaders?.get?.('Authorization') || lastCapturedHeaders?.['Authorization'];
    assert.ok(!authHeader, 'Authorization header should not be present');
  });

  // Prevents simultaneous component mounting from firing redundant duplicate GET network requests
  it('deduplicates concurrent in-flight GET requests and returns identical response clones', async () => {
    const client = createApiClient({
      baseUrl: 'http://localhost:8000/api/v1',
      fetch: mockFetch as any,
    });

    // Fire two identical GET requests simultaneously
    const [res1, res2] = await Promise.all([
      client.GET('/hubs', {}),
      client.GET('/hubs', {}),
    ]);

    // Invariant: The underlying fetch was only invoked once!
    assert.strictEqual(mockFetchCallCount, 1, 'In-flight deduplicator must collapse simultaneous GETs into 1 network call');
    assert.deepStrictEqual(res1.data, res2.data);
  });

});
