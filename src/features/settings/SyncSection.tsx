import { useRef, useState, type ChangeEvent } from 'react';
import { ClipboardCopy, ClipboardPaste, Download, FileUp, Share2 } from 'lucide-react';
import { useTripStore } from '@/store/useTripStore';
import { Button, TextArea, toast } from '@/ui';
import { MAX_IMPORT_BYTES, copyText, deliverFile, exportFilename, parseImportText, readFileText } from './syncFile';
import s from './Settings.module.css';

interface ImportMessage {
  ok: boolean;
  title: string;
  lines: string[];
}

/** 資料同步：兩支手機各自記帳，互相匯出／匯入合併（以 id＋更新時間去重，刪除用墓碑同步） */
export function SyncSection() {
  const importBundle = useTripStore((st) => st.importBundle);
  const [includeItinerary, setIncludeItinerary] = useState(false);
  const [busy, setBusy] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);
  const [exportText, setExportText] = useState<string | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [message, setMessage] = useState<ImportMessage | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const exportAreaRef = useRef<HTMLTextAreaElement>(null);

  /* ───── 匯出 ───── */

  function buildJson(): { json: string; filename: string } {
    const st = useTripStore.getState();
    // 不縮排：檔案小一半，貼到聊天軟體也比較不會被截斷
    return { json: JSON.stringify(st.buildExport()), filename: exportFilename(st.settings.deviceOwner) };
  }

  async function onExport() {
    const { json, filename } = buildJson();
    setExportNote(null);
    const outcome = await deliverFile(filename, json);
    if (outcome === 'shared') {
      setExportNote('已開啟分享。對方收到檔案後，到設定裡按「選擇檔案匯入」就能合併。');
    } else if (outcome === 'cancelled') {
      setExportNote('已取消分享。需要的話可以再按一次，或改用「複製資料文字」。');
    } else if (outcome === 'downloaded') {
      setExportNote(`已產生檔案 ${filename}。如果瀏覽器沒有開始下載，請改按「複製資料文字」，貼到 LINE 傳給對方。`);
    } else {
      setExportText(json);
      setExportNote('這個環境不能產生檔案，已改為顯示資料文字。請複製下面的文字，貼到 LINE 傳給對方。');
    }
  }

  async function onCopyText() {
    const { json } = buildJson();
    setExportText(json);
    const ok = await copyText(json);
    setExportNote(
      ok
        ? '已複製資料文字。貼到 LINE 傳給對方，對方在「貼上資料文字」那裡貼上即可。'
        : '沒辦法自動複製。請按一下下面的文字框、長按選「全選」後拷貝，或按「再複製一次」。',
    );
  }

  async function onCopyAgain() {
    if (!exportText) return;
    const ok = await copyText(exportText, exportAreaRef.current);
    if (ok) setExportNote('已複製資料文字。');
    else {
      exportAreaRef.current?.focus();
      exportAreaRef.current?.select();
      setExportNote('已幫你選取全部文字，請長按後選「拷貝」。');
    }
  }

  /* ───── 匯入 ───── */

  async function runImport(text: string) {
    const parsed = parseImportText(text);
    if (!parsed.ok) {
      setMessage({ ok: false, title: '匯入失敗', lines: [parsed.error] });
      return;
    }
    const res = await importBundle(parsed.value, { includeItinerary });
    if (!res.ok) {
      setMessage({ ok: false, title: '匯入失敗', lines: [res.error ?? '資料無法匯入，請確認是從這個 App 匯出的檔案'] });
      return;
    }
    const st = res.expenses;
    const lines: string[] = [];
    if (st) {
      lines.push(`新增 ${st.added} 筆、更新 ${st.updated} 筆、刪除 ${st.deleted} 筆`);
      if (st.added + st.updated + st.deleted === 0) lines.push('兩支手機的記帳已經一樣，沒有需要合併的資料。');
      else if (st.unchanged > 0) lines.push(`另有 ${st.unchanged} 筆本來就一樣，沒有動。`);
    }
    if (res.itineraryReplaced) lines.push('行程：已套用對方較新的行程。');
    else if (includeItinerary) lines.push('行程：維持這支手機的版本（對方的行程沒有比較新）。');
    else lines.push('行程：沒有套用（沒有勾選「也套用對方的行程」）。');
    if (res.remindersMerged) lines.push(`出發前待辦：合併了 ${res.remindersMerged} 項對方已完成的勾選。`);
    setMessage({ ok: true, title: '匯入完成', lines });
    setPasteText('');
    toast('已合併對方的資料', 'success');
  }

  async function onPickFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // 讓同一個檔案可以再選一次
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setMessage({ ok: false, title: '匯入失敗', lines: ['這個檔案太大了，不像是記帳資料，請確認有選對檔案（應該是 kansai-trip-….json）。'] });
      return;
    }
    setBusy(true);
    try {
      runImport(await readFileText(file));
    } catch {
      setMessage({ ok: false, title: '匯入失敗', lines: ['讀不到這個檔案。請重新選擇，或改用「貼上資料文字」。'] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={s.section} aria-labelledby="sync-title">
      <h3 id="sync-title" className={s.title}>
        資料同步
      </h3>
      <p className={s.hint}>
        資料只存在這支手機。你和太太各自記帳後，互相匯出、匯入就會合併成同一份帳；重複匯入不會重複記，刪掉的支出也會一起同步。
      </p>

      <div className={s.actions}>
        <Button variant="primary" block icon={<Share2 />} onClick={onExport}>
          匯出資料
        </Button>
        <Button variant="secondary" block icon={<ClipboardCopy />} onClick={onCopyText}>
          複製資料文字
        </Button>
      </div>
      {exportNote && (
        <p className={s.note} role="status">
          {exportNote}
        </p>
      )}
      {exportText !== null && (
        <>
          <TextArea
            ref={exportAreaRef}
            className={s.mono}
            readOnly
            aria-label="匯出的資料文字"
            value={exportText}
            onFocus={(e) => e.currentTarget.select()}
          />
          <Button variant="secondary" block icon={<Download />} onClick={onCopyAgain}>
            再複製一次
          </Button>
        </>
      )}

      <hr className={s.divider} />

      <label className={s.check}>
        <input type="checkbox" checked={includeItinerary} onChange={(e) => setIncludeItinerary(e.target.checked)} />
        <span>也套用對方的行程（對方較新時）。不勾選的話只合併記帳和待辦勾選。</span>
      </label>

      <div className={s.actions}>
        <Button variant="secondary" block icon={<FileUp />} disabled={busy} onClick={() => fileRef.current?.click()}>
          {busy ? '讀取中…' : '選擇檔案匯入'}
        </Button>
        <input ref={fileRef} type="file" accept=".json,.txt,application/json,text/plain" hidden onChange={onPickFile} />
      </div>

      <TextArea
        className={s.mono}
        aria-label="貼上資料文字"
        placeholder="或在這裡貼上對方傳來的資料文字（以 { 開頭）"
        value={pasteText}
        onChange={(e) => setPasteText(e.target.value)}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
      />
      <Button variant="secondary" block icon={<ClipboardPaste />} disabled={!pasteText.trim()} onClick={() => runImport(pasteText)}>
        匯入貼上的資料
      </Button>

      {message && (
        <div className={[s.result, !message.ok && s.resultError].filter(Boolean).join(' ')} role={message.ok ? 'status' : 'alert'}>
          <span className={s.resultTitle}>{message.title}</span>
          {message.lines.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </div>
      )}
    </section>
  );
}
