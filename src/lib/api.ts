const apiBase = (typeof window !== 'undefined' && (window as unknown as { electronAPI?: { apiBase?: string } }).electronAPI?.apiBase) ?? '';

async function request<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const url = path.startsWith('http') ? path : `${apiBase}${path}`;
  let res: Response;
  try {
    res = await fetch(url, {
      ...opts,
      headers: { 'Content-Type': 'application/json', ...opts.headers } as HeadersInit,
    });
  } catch (e) {
    if (e instanceof TypeError && e.message?.includes('fetch')) {
      throw new Error('网络异常，请检查连接');
    }
    throw e;
  }
  if (!res.ok) {
    if (res.status === 401) {
      throw new Error('请检查 config.json 中的认证信息');
    }
    const d = await res.json().catch(() => ({}));
    throw new Error((d as { error?: string })?.error || res.statusText);
  }
  return res.json().catch(() => ({} as T));
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body !== undefined ? JSON.stringify(body) : undefined }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};
