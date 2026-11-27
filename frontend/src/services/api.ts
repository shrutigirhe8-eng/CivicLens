export async function postJson(path: string, payload: object, redirect?: RequestRedirect): Promise<Response> {
  return fetch(path, {
    method: 'POST',
    credentials: 'omit',
    redirect,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  })
}

export function getCurrentAuthentication(token: string): Promise<Response> {
  return fetch('/api/v1/auth/me', {
    method: 'GET',
    credentials: 'omit',
    redirect: 'error',
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  })
}
