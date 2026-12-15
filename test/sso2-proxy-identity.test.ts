import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Request } from 'express';

vi.mock('../src/packages/auth/functions.js', () => ({
  authGroupMappingsExist: () => false,
  generateJwt: (user: string) => `jwt-for-${user}`,
  getUserRoles: async (_u: string, d: string, a: string[]) => ({ allowed_roles: a, default_role: d }),
  mapGroupsToRoles: (groups: string[]) => ({ allowed_roles: groups.length ? ['user'] : [], default_role: 'user' }),
  syncRolesToDB: async () => {},
}));

import { SSO2AuthAdapter } from '../src/packages/auth/adapters/SSO2AuthAdapter.js';

const req = (headers: Record<string, string>) => ({ headers, url: '/' }) as unknown as Request;

describe('SSO2AuthAdapter proxy-session fallback', () => {
  beforeEach(() => {
    process.env['AUTH_SSO_STATUS_URL'] = 'https://proxy.test/ssostatus';
  });
  afterEach(() => {
    delete process.env['AUTH_SSO_STATUS_URL'];
    vi.unstubAllGlobals();
  });

  it('uses proxy headers when present and never calls the proxy', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const groups = Buffer.from(JSON.stringify({ g: true })).toString('base64');
    const res = await SSO2AuthAdapter.validate(req({ 'x-sub': 'alice', 'x-groups': groups }));
    expect(res.success).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks the proxy about the forwarded cookie when X-Sub is absent', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: async () => ({ authenticated: true, groups: { a: true, b: false }, sub: 'bob' }),
      ok: true,
    });
    vi.stubGlobal('fetch', fetchMock);
    const res = await SSO2AuthAdapter.validate(req({ cookie: 'mod_auth_openidc_session_plandev=abc' }));
    expect(res).toMatchObject({ success: true, userId: 'bob' });
    expect(fetchMock.mock.calls[0][1].headers.cookie).toBe('mod_auth_openidc_session_plandev=abc');
  });

  it('fails when the proxy says not authenticated', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ json: async () => ({ authenticated: false }), ok: true }));
    expect((await SSO2AuthAdapter.validate(req({ cookie: 'x=y' }))).success).toBe(false);
  });

  it('fails closed when the proxy is unreachable, and when no cookie is sent', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));
    expect((await SSO2AuthAdapter.validate(req({ cookie: 'x=y' }))).success).toBe(false);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect((await SSO2AuthAdapter.validate(req({}))).success).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('is disabled when AUTH_SSO_STATUS_URL is unset', async () => {
    delete process.env['AUTH_SSO_STATUS_URL'];
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect((await SSO2AuthAdapter.validate(req({ cookie: 'x=y' }))).success).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
