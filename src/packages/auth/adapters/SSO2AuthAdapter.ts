import type { AuthAdapter, ValidateResponse } from '../../../types/auth.js';
import { getEnv } from '../../../env.js';
import { generateJwt, getUserRoles } from '../functions.js';

/**
 * DEV-ONLY PLACEHOLDER. The real access control for plandev today is the
 * sso2csso-proxy EntraID gate in front of this whole site (Require claim
 * groups:moonfall.eha.webservices) -- anyone who reaches this gateway has
 * already passed that. This adapter does not inspect the caller's identity at
 * all: it unconditionally grants the no-auth admin role set
 * (DEFAULT_ROLE_NO_AUTH / ALLOWED_ROLES_NO_AUTH), the same roles AUTH_TYPE=none
 * already hands out to anyone who submits the native login form.
 *
 * Replace with a real identity mapping (e.g. calling back out to the proxy's
 * CSSO-compatible API, GET https://<host>/ssostatus, forwarding the request's
 * cookies, and mapping its groups via AUTH_GROUP_ROLE_MAPPINGS) before this is
 * anything other than a development server.
 */
export const SSO2AuthAdapter: AuthAdapter = {
  logout: async (): Promise<boolean> => true,

  validate: async (): Promise<ValidateResponse> => {
    const { DEFAULT_ROLE_NO_AUTH, ALLOWED_ROLES_NO_AUTH } = getEnv();
    const username = 'sso2-skeleton-user';

    const { allowed_roles, default_role } = await getUserRoles(username, DEFAULT_ROLE_NO_AUTH, ALLOWED_ROLES_NO_AUTH);

    return {
      message: 'SSO2 skeleton adapter: unconditionally authorized (development placeholder)',
      redirectURL: '',
      success: true,
      token: generateJwt(username, default_role, allowed_roles) ?? undefined,
      userId: username,
    };
  },
};
