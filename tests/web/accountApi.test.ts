import assert from 'node:assert/strict';
import { test } from 'node:test';
import { api, ApiError } from '../../apps/web/src/accountApi';

// 브라우저 대신 응답만 대체해 실제 계정이나 메일 서버 없이 오류 안내를 검증합니다.
test('정적 호스트가 HTML을 보내면 사용자에게 서버 응답 오류를 안내한다', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('<html></html>'));
  await assert.rejects(api('/auth/options'), (error: Error) =>
    error instanceof ApiError && error.message.includes('서버 응답'));
});

test('페이지 이동으로 취소한 요청은 연결 오류로 바꾸지 않는다', async t => {
  const request = new AbortController();
  request.abort();
  t.mock.method(globalThis, 'fetch', async () => { throw request.signal.reason; });
  await assert.rejects(api('/download/status', { signal: request.signal }), { name: 'AbortError' });
});

test('로그아웃의 빈 성공 응답을 처리한다', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }));
  assert.equal(await api('/auth/logout', { method: 'POST' }), undefined);
});

test('서버가 보낸 구체적인 오류 설명을 유지한다', async t => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ detail: '프로필 사진 크기를 확인해주세요.' }, { status: 422 }));
  await assert.rejects(api('/profile'), { message: '프로필 사진 크기를 확인해주세요.' });
});
