export function requiredOidcScopes(configuredScopes) {
  const scopes = new Set(String(configuredScopes || '').split(/\s+/).filter(Boolean));
  scopes.add('openid');
  scopes.add('profile');
  return [...scopes];
}
