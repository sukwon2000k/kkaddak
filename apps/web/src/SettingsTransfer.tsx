import { WebButton } from './ui/WebUI';
import { useId, useRef, useState } from 'react';
import { CheckCircle2, Download, FileJson, Upload } from 'lucide-react';
import { readBindings } from '../../../packages/core/src/catalog';
import {
  controlConflict, migrateScrollSettings, type ExtraBinding, type Settings,
} from '../../../packages/core/src/controller';

type Backup = { settings: Settings; bindings: ExtraBinding[] };
type Selection = Backup & { filename: string };

const MAX_FILE_SIZE = 100_000;

/** 지원하는 백업 형식만 읽고 충돌하는 설정은 적용하기 전에 걸러냅니다. */
async function loadBackup(file: File): Promise<Selection> {
  if (file.size > MAX_FILE_SIZE) throw new Error('100KB 이하의 설정 파일을 선택해 주세요.');
  let raw: unknown;
  try { raw = JSON.parse(await file.text()); }
  catch { throw new Error('파일을 읽을 수 없어요. 까딱에서 내보낸 JSON 파일인지 확인해 주세요.'); }
  if (typeof raw !== 'object' || raw === null || !('schema' in raw) ||
      ![3, 4, 5].some(version => version === raw.schema) || !('settings' in raw) ||
      !('bindings' in raw) || !Array.isArray(raw.bindings)) {
    throw new Error('지원하지 않는 설정 파일이에요. 까딱에서 내보낸 JSON 파일을 골라 주세요.');
  }
  const settings = migrateScrollSettings(raw.settings);
  if (!settings) throw new Error('제어 설정이나 목록 구성에 올바르지 않은 값이 있어요.');
  const bindings = readBindings(raw.bindings);
  if (bindings.length !== raw.bindings.length) throw new Error('중복되거나 지원하지 않는 손동작 연결이 있어요.');
  const conflict = controlConflict(settings, bindings);
  if (conflict) throw new Error(conflict);
  return { settings, bindings, filename: file.name };
}

/** 파일 선택과 실제 적용을 구분해 기존 설정이 바로 바뀌지 않게 합니다. */
export function SettingsTransfer({ onExport, onImport }: {
  onExport: () => void;
  onImport: (backup: Backup) => string | null;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const sequence = useRef(0);
  const description = useId();
  const [selection, setSelection] = useState<Selection | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  async function selectFile(file: File) {
    const request = ++sequence.current;
    setSelection(null);
    setError('');
    setStatus('');
    setLoading(true);
    try {
      const next = await loadBackup(file);
      if (request === sequence.current) setSelection(next);
    } catch (reason) {
      if (request === sequence.current) setError(reason instanceof Error ? reason.message : '설정 파일을 확인해 주세요.');
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }

  return <section className="settings-transfer" aria-label="설정 백업">
    <section className="settings-transfer-panel">
      <header><span className="settings-transfer-icon"><Upload size={20} /></span>
        <div><h2>설정 가져오기</h2><p id={description}>까딱에서 내보낸 JSON 설정 파일을 불러옵니다.</p></div>
      </header>
      <div className="settings-transfer-drop" data-dragging={dragging}
        onDragOver={event => {event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; setDragging(true);}}
        onDragLeave={event => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
        }}
        onDrop={event => {
          event.preventDefault();
          setDragging(false);
          const file = event.dataTransfer.files[0];
          if (file) void selectFile(file);
        }}>
        <FileJson size={23} aria-hidden="true" />
        <p>{loading ? '파일 확인 중…' : selection ? selection.filename : '파일을 이곳에 끌어 놓을 수 있어요.'}</p>
        <WebButton type="button" className="button secondary" aria-describedby={description}
          onClick={() => fileInput.current?.click()}>{selection ? '다른 파일 선택' : '설정 파일 선택'}</WebButton>
        <input ref={fileInput} type="file" accept=".json,application/json" aria-label="설정 JSON 파일" hidden
          onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void selectFile(file);
          }} />
      </div>
      {selection && <>
        <dl className="settings-transfer-preview">
          <div><dt>조작할 손</dt><dd>{selection.settings.side === 'Left' ? '왼손' : '오른손'}</dd></div>
          <div><dt>기능 연결</dt><dd>{selection.bindings.length}개</dd></div>
          <div><dt>내 목록</dt><dd>{selection.settings.menus?.custom?.length ?? 0}개</dd></div>
        </dl>
        <p>적용하면 현재 제어 설정과 손동작 연결이 파일의 내용으로 바뀌어요.</p>
        <div className="settings-transfer-actions">
          <WebButton type="button" className="button secondary" onClick={() => {
            setSelection(null); setError('');
          }}>취소</WebButton>
          <WebButton type="button" className="button primary" onClick={() => {
            const problem = onImport(selection);
            if (problem) { setError(problem); return; }
            setSelection(null);
            setError('');
            setStatus('설정을 가져왔어요. 제어 화면에서 제어를 다시 시작해 주세요.');
          }}>설정 적용</WebButton>
        </div>
      </>}
      {error && <p className="error-box" role="alert">{error}</p>}
      {status && <p className="settings-transfer-success" role="status"><CheckCircle2 size={17} />{status}</p>}
    </section>
    <section className="settings-transfer-panel">
      <header><span className="settings-transfer-icon"><Download size={20} /></span>
        <div><h2>설정 내보내기</h2><p>현재 제어 설정과 손동작 연결을 JSON 파일로 저장합니다.</p></div>
      </header>
      <p>스킬 영상과 음향, 계정 정보는 내보내기 파일에 포함되지 않아요.</p>
      <WebButton type="button" className="button secondary" onClick={onExport}><Download size={16} /> 설정 파일 내려받기</WebButton>
    </section>
  </section>;
}
