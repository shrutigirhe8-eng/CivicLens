export async function postJson(path: string, payload: object, redirect?: RequestRedirect): Promise<Response> {
  return fetch(path, {
    method: 'POST',
    credentials: 'omit',
    redirect,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  })
}

function protectedRequest(path: string, token: string, method: 'GET' | 'PATCH' | 'POST', changes?: object,
  signal?: AbortSignal, extraHeaders?: Record<string, string>): Promise<Response> {
  const headers = { Accept: 'application/json', Authorization: `Bearer ${token}` }
  const multipart = changes instanceof FormData
  return fetch(path, {
    method,
    credentials: 'omit',
    redirect: 'error',
    headers: changes && !multipart ? { ...headers, ...extraHeaders, 'Content-Type': 'application/json' } : { ...headers, ...extraHeaders },
    body: multipart ? changes : changes ? JSON.stringify(changes) : undefined,
    signal,
  })
}

export function getCurrentAuthentication(token: string, signal?: AbortSignal): Promise<Response> {
  return protectedRequest('/api/v1/auth/me', token, 'GET', undefined, signal)
}

export function getProfile(token: string, signal?: AbortSignal): Promise<Response> {
  return protectedRequest('/api/v1/citizens/me/profile', token, 'GET', undefined, signal)
}

export function patchProfile(token: string, changes: object): Promise<Response> {
  return protectedRequest('/api/v1/citizens/me/profile', token, 'PATCH', changes)
}

export function postComplaint(token: string, payload: object, key: string): Promise<Response> {
  return protectedRequest('/api/v1/complaints', token, 'POST', payload, undefined, { 'Idempotency-Key': key })
}

export function lookupComplaintAddress(token: string, payload: object): Promise<Response> {
  return protectedRequest('/api/v1/complaints/address-lookup', token, 'POST', payload)
}
