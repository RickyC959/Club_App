import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createApiClient } from '@clubhub/api-client';

// ============================================================================
// LAYER 3: CROSS-PLATFORM & RESILIENCE TESTS (MOBILE CLIENT RESILIENCE)
// ============================================================================

describe('Layer 3: Mobile Resilience & Offline Recovery Tests', () => {

  // Prevents mobile app freeze when network hangs indefinitely by validating timeout abort signals
  it('correctly propagates AbortError when a network request exceeds client timeout limit', async () => {
    const mockHangingFetch = async (input: any, init?: any): Promise<Response> => {
      const signal = init?.signal || (typeof Request !== 'undefined' && input instanceof Request ? input.signal : undefined);
      return new Promise((resolve, reject) => {
        if (signal?.aborted) {
          const err = new Error('The operation was aborted due to network timeout');
          err.name = 'AbortError';
          return reject(err);
        }
        if (signal) {
          signal.addEventListener('abort', () => {
            const err = new Error('The operation was aborted due to network timeout');
            err.name = 'AbortError';
            reject(err);
          });
        }
      });
    };

    const controller = new AbortController();
    const client = createApiClient({
      baseUrl: 'http://localhost:8000/api/v1',
      fetch: mockHangingFetch as any,
    });

    const requestPromise = client.GET('/hubs', {
      signal: controller.signal,
    });

    // Trigger timeout abort after 10ms
    setTimeout(() => controller.abort(), 10);

    await assert.rejects(async () => {
      await requestPromise;
    }, (err: any) => {
      assert.strictEqual(err.name, 'AbortError');
      return true;
    });
  });

  // Prevents crash loops when mobile device undergoes offline-to-online network transitions
  it('gracefully handles offline network errors and recovers on subsequent requests', async () => {
    let isOffline = true;

    const mockFlakyFetch = async (): Promise<Response> => {
      if (isOffline) {
        throw new TypeError('Network request failed (offline)');
      }
      return new Response(JSON.stringify([{ id: 'hub_1', name: 'Back Online Hub' }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const client = createApiClient({
      baseUrl: 'http://localhost:8000/api/v1',
      fetch: mockFlakyFetch as any,
    });

    // First attempt fails while device is offline
    let failedWhileOffline = false;
    try {
      await client.GET('/hubs', {});
    } catch (err: any) {
      failedWhileOffline = true;
      assert.match(err.message, /offline/);
    }
    assert.strictEqual(failedWhileOffline, true, 'Expected offline fetch to throw');

    // Device reconnects to Wi-Fi
    isOffline = false;

    // Retry succeeds cleanly
    const retryRes = await client.GET('/hubs', {});
    assert.strictEqual(retryRes.response.status, 200);
    assert.strictEqual((retryRes.data as any)[0].name, 'Back Online Hub');
  });

});
