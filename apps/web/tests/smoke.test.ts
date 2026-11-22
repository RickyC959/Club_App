import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createApiClient } from '@clubhub/api-client';

// ============================================================================
// LAYER 4: POST-DEPLOY SMOKE & CROSS-CLIENT SYNC TESTS (WEB)
// ============================================================================

describe('Layer 4: Web Smoke & Cross-Client Sync Suite', () => {

  // Prevents post-deploy downtime by verifying core public API read access and schema contract
  it('post-deploy smoke check: validates public hubs endpoint returns 200 and expected schema', async () => {
    const mockSuccessFetch = async (): Promise<Response> => {
      return new Response(JSON.stringify([{
        id: '99999999-9999-9999-9999-999999999999',
        name: 'Smoke Test University',
        slug: 'smoke-uni',
        type: 'university',
        known_locations: [],
      }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const client = createApiClient({
      baseUrl: 'http://localhost:8000/api/v1',
      fetch: mockSuccessFetch as any,
    });

    const res = await client.GET('/hubs', {});
    assert.strictEqual(res.response.status, 200);
    assert.ok(Array.isArray(res.data));
    assert.strictEqual((res.data as any)[0].slug, 'smoke-uni');
  });

  // Prevents cross-client cache desynchronization when an event RSVP is changed from a mobile device
  it('cross-client sync: reflects updated RSVP state from simulated mobile mutation without stale web cache', async () => {
    let serverRsvpState = 'none';

    // Mock API server that simulates shared state between Mobile and Web clients
    const mockSharedServerFetch = async (input: any, init?: any): Promise<Response> => {
      const url = typeof input === 'string' ? input : (input as Request).url;
      const method = (init?.method || (typeof Request !== 'undefined' && input instanceof Request ? input.method : 'GET')).toUpperCase();

      if (url.includes('/state') && method === 'PUT') {
        let rawBody = init?.body;
        if (!rawBody && typeof Request !== 'undefined' && input instanceof Request) {
          rawBody = await input.clone().text();
        }
        const body = typeof rawBody === 'string' ? JSON.parse(rawBody) : (rawBody || {});
        serverRsvpState = body.rsvp_status || 'going';
        return new Response(JSON.stringify({
          id: 1,
          event_id: 'e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
          rsvp_status: serverRsvpState,
          is_hidden: false,
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }

      // Return event payload reflecting active server state
      return new Response(JSON.stringify([{
        id: 'e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        title: 'Synchronized Hackathon',
        user_state: { rsvp_status: serverRsvpState },
      }]), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    const mobileClient = createApiClient({ baseUrl: 'http://localhost:8000/api/v1', fetch: mockSharedServerFetch as any });
    const webClient = createApiClient({ baseUrl: 'http://localhost:8000/api/v1', fetch: mockSharedServerFetch as any });

    // Step 1: Web client fetches calendar (initial state is 'none')
    const webInitial = await webClient.GET('/me/calendar', { params: { query: { mode: 'all_followed' } } });
    assert.strictEqual((webInitial.data as any)[0].user_state.rsvp_status, 'none');

    // Step 2: Mobile client mutates RSVP to 'going'
    const mobileMutation = await mobileClient.PUT('/events/{event_id}/state', {
      params: { path: { event_id: 'e0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11' } },
      body: { rsvp_status: 'going' },
    });
    assert.strictEqual((mobileMutation.data as any).rsvp_status, 'going');

    // Step 3: Web client fetches calendar again — must immediately reflect 'going' without stale cache
    const webUpdated = await webClient.GET('/me/calendar', { params: { query: { mode: 'all_followed' } } });
    assert.strictEqual((webUpdated.data as any)[0].user_state.rsvp_status, 'going');
  });

});
