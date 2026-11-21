import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('API URL Resolution Engine', () => {
  it('correctly maps Android loopback to 10.0.2.2 when running in emulator', () => {
    function resolveUrl(platform: string, envUrl?: string, hostUri?: string): string {
      if (envUrl) return envUrl;
      if (hostUri) {
        const ip = hostUri.split(':')[0];
        if (ip && ip !== 'localhost' && ip !== '127.0.0.1') {
          return `http://${ip}:8000/api/v1`;
        }
      }
      if (platform === 'android') {
        return 'http://10.0.2.2:8000/api/v1';
      }
      return 'http://127.0.0.1:8000/api/v1';
    }

    // Android emulator without Metro hostUri -> 10.0.2.2
    assert.equal(resolveUrl('android'), 'http://10.0.2.2:8000/api/v1');

    // iOS simulator -> 127.0.0.1
    assert.equal(resolveUrl('ios'), 'http://127.0.0.1:8000/api/v1');

    // Physical device connected via Metro on LAN Wi-Fi
    assert.equal(
      resolveUrl('android', undefined, '192.168.1.150:8081'),
      'http://192.168.1.150:8000/api/v1'
    );

    // Explicit environment variable override takes top priority
    assert.equal(
      resolveUrl('android', 'https://api.clubhub.app/api/v1', '192.168.1.150:8081'),
      'https://api.clubhub.app/api/v1'
    );
  });
});
