export type Account = { id: string; username: string; email: string; nickname: string; avatar_id: string | null };

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** 웹과 설치형이 같은 경로로 계정 API를 호출합니다. 인증 쿠키는 브라우저가 관리합니다. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch('/api' + path, { ...init, credentials: 'same-origin' });
  } catch {
    throw new ApiError(0, '서버에 연결하지 못했어요. 잠시 후 다시 시도해주세요.');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const detail = typeof body.detail === 'string' ? body.detail : response.status === 422
      ? '입력 형식을 확인해주세요.' : '서버에 연결하지 못했어요.';
    throw new ApiError(response.status, detail);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function jsonRequest(method: string, value: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) };
}
