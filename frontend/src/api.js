export async function request(path, { invite, headers: extra, ...options } = {}) {
  const headers = new Headers(extra);
  if (invite) headers.set('X-Invite', invite);
  const response = await fetch('/api/' + path, {
    credentials: 'same-origin',
    ...options,
    headers,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw Object.assign(new Error(error.detail || 'The request could not be completed.'), {
      status: response.status,
      pinRequired: Boolean(error.pinRequired),
    });
  }
  return response;
}

export async function json(path, options) {
  return (await request(path, options)).json();
}

export function body(value, method = 'POST') {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) };
}
