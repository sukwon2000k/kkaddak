import { useEffect, useId, useRef, useState } from 'react';
import { WebButton, WebInput } from '../ui/WebUI';
import { api, jsonRequest } from '../accountApi';

type Props = { field: 'username' | 'nickname'; currentNickname?: string; onValueChange?: (value: string) => void };

/** 입력이 바뀌면 이전 확인을 무효화하고, 확인 중 다른 값을 입력해도 이전 응답을 버린다. */
export function CheckedNameField({ field, currentNickname, onValueChange }: Props) {
  const id = useId();
  const request = useRef<AbortController | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(currentNickname ?? '');
  const [status, setStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'error'>('idle');
  const [error, setError] = useState('');
  const nickname = field === 'nickname';
  const label = nickname ? '닉네임' : '아이디';
  const normalized = nickname ? value.trim() : value.toLowerCase();
  const valid = nickname ? [...normalized].length >= 2 && [...normalized].length <= 30 : /^[a-z0-9_]{4,40}$/.test(normalized);
  const unchanged = currentNickname !== undefined && normalized === currentNickname;
  const confirmed = unchanged || status === 'available';
  const hint = nickname ? '앞뒤 공백을 빼고 2~30자' : '영문·숫자·밑줄 4~40자';
  const message = unchanged ? '현재 사용 중인 닉네임이에요.' :
    status === 'checking' ? '확인 중이에요.' : status === 'available' ? '사용할 수 있어요.' :
    status === 'taken' ? '이미 사용 중이에요. 다른 값을 입력해주세요.' :
    status === 'error' ? error : hint;

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    container.current?.querySelector('input')?.setCustomValidity(
      confirmed ? '' : valid ? label + ' 중복 확인을 눌러주세요.' : hint,
    );
  }, [confirmed, valid, label, hint]);

  async function check() {
    if (!valid || confirmed) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setStatus('checking');
    try {
      const path = currentNickname === undefined ? '/auth/availability' : '/profile/nickname-availability';
      const result = await api<{available: boolean}>(path, {
        ...jsonRequest('POST', {field, value: normalized}), signal: controller.signal,
      });
      if (!controller.signal.aborted) setStatus(result.available ? 'available' : 'taken');
    } catch (cause) {
      if (controller.signal.aborted) return;
      setError(cause instanceof Error ? cause.message : '다시 확인해주세요.');
      setStatus('error');
    }
  }

  return <div className="account-name-field" ref={container}>
    <label htmlFor={id}>{label}</label>
    <div className="account-name-row">
      <WebInput id={id} name={field} value={value} required autoComplete={field}
        maxLength={nickname ? 30 : 40} aria-describedby={id + '-hint'}
        aria-invalid={status === 'taken'} onChange={event => {
          request.current?.abort();
          setValue(event.target.value);
          onValueChange?.(event.target.value);
          setStatus('idle');
        }}/>
      <WebButton type="button" className="name-check" onClick={check}
        disabled={!valid || confirmed || status === 'checking'}>
        {confirmed ? '확인됨' : status === 'checking' ? '확인 중' : '중복 확인'}
      </WebButton>
    </div>
    <small id={id + '-hint'} aria-live="polite" data-state={unchanged ? 'idle' : status}>{message}</small>
  </div>;
}
