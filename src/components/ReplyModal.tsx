import { useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useSession, useUI } from '@/lib/store';
import { MODERATE_FN_URL } from '@/lib/supabase';
import type { Comment, Thread } from '@/lib/types';
import { X, Image as ImageIcon, Trash2 } from 'lucide-react';

const MAX_FILE = 4 * 1024 * 1024;
const LINK_RE = /https?:\/\/|www\.|\.(com|ru|net|org)\b/i;

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function validateImage(file: File, allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']): string | null {
  if (!allowed.includes(file.type)) return 'Допустимы только jpg, png, gif или webp';
  if (file.size > MAX_FILE) return 'Файл больше 4 МБ — выберите поменьше';
  return null;
}

/** Enqueue a background AI moderation check for a published post. */
export function enqueueModeration(postType: 'thread' | 'comment', postId: string, text: string) {
  setTimeout(async () => {
    try {
      const resp = await fetch(MODERATE_FN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const json = await resp.json().catch(() => null);
      const verdict: string = json?.verdict ?? 'error';
      const nextStatus = verdict === 'ok' ? 'approved' : 'hidden';
      const table = postType === 'thread' ? 'threads' : 'comments';
      await supabase.from(table).update({ status: nextStatus }).eq('id', postId);
      await supabase.from('moderation_log').insert({ post_type: postType, post_id: postId, verdict });
      window.dispatchEvent(new CustomEvent('linkflow_moderated', { detail: { postType, postId, status: nextStatus } }));
    } catch {
      await supabase.from('moderation_log').insert({ post_type: postType, post_id: postId, verdict: 'network_error' });
    }
  }, 0);
}

interface Props {
  thread: Thread;
  parent: Comment | null;
  onClose: () => void;
}

export function ReplyModal({ thread, parent, onClose }: Props) {
  const { profile, refreshProfile } = useSession();
  const { pushToast } = useUI();
  const [body, setBody] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  if (!profile) return null;

  const verified = profile.status === 'verified';
  const limitMs = verified ? 3 * 60_000 : 10 * 60_000;
  const lastPost = profile.last_post_at ? new Date(profile.last_post_at).getTime() : 0;
  const waitLeft = Math.max(0, limitMs - (Date.now() - lastPost));
  const waitMin = Math.ceil(waitLeft / 60000);

  const pickFile = async (f: File | undefined) => {
    if (!f) return;
    const err = validateImage(f);
    if (err) {
      pushToast({ kind: 'error', title: 'Изображение не принято', body: err });
      return;
    }
    setImage(await fileToDataUrl(f));
  };

  const submit = async () => {
    setError('');
    if (!body.trim()) {
      setError('Введите текст ответа');
      return;
    }
    if (waitLeft > 0) {
      setError(verified
        ? `Анти­спам: следующий пост через ${waitMin} мин`
        : `Новичкам: 1 пост в 10 минут. Следующий через ${waitMin} мин`);
      return;
    }
    if (!verified && LINK_RE.test(body)) {
      setError('Новичкам ссылки публиковать нельзя — станьте «Проверенным»');
      return;
    }
    setBusy(true);
    const { data, error: insErr } = await supabase
      .from('comments')
      .insert({
        thread_id: thread.id,
        parent_id: parent?.id ?? null,
        author_id: profile.id,
        body: body.trim(),
        image,
        status: 'pending',
      })
      .select()
      .single();
    if (insErr || !data) {
      setError('Не удалось отправить ответ');
      setBusy(false);
      return;
    }
    const { data: prof } = await supabase
      .from('profiles')
      .update({ coins: profile.coins + 2, last_post_at: new Date().toISOString() })
      .eq('id', profile.id)
      .select()
      .single();
    if (prof) useSession.getState().setProfile(prof as any);
    enqueueModeration('comment', (data as Comment).id, body.trim());
    pushToast({ kind: 'info', title: 'Ответ опубликован', body: '+2 LP · на проверке ИИ' });
    await refreshProfile();
    setBusy(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4" onClick={onClose}>
      <div className="card-base fade-up w-full max-w-lg p-5 sm:rounded-[22px] rounded-b-none" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-main">
            Ответ {parent ? 'на комментарий' : `в «${thread.title.slice(0, 30)}…»`}
          </h3>
          <button onClick={onClose} className="text-dim hover:text-main"><X size={18} /></button>
        </div>
        {parent && (
          <div className="text-xs text-dim border-l-2 pl-2.5 mb-3 border-soft" style={{ borderColor: 'var(--accent)' }}>
            {parent.body.slice(0, 120)}…
          </div>
        )}
        <textarea
          className="input-field p-3 text-sm min-h-[110px] resize-none"
          placeholder="Ваш ответ…"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        {image && (
          <div className="relative mt-2 inline-block">
            <img src={image} alt="" className="rounded-xl max-h-40" />
            <button className="absolute top-1.5 right-1.5 p-1.5 rounded-lg bg-black/60 text-white" onClick={() => setImage(null)}>
              <Trash2 size={14} />
            </button>
          </div>
        )}
        {error && <div className="text-xs text-red-400 bg-red-500/10 rounded-xl px-3 py-2 mt-2">{error}</div>}
        <div className="flex items-center justify-between mt-3">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" hidden
            onChange={(e) => pickFile(e.target.files?.[0])} />
          <button className="flex items-center gap-1.5 text-xs text-dim hover:text-accent transition-colors"
            onClick={() => fileRef.current?.click()}>
            <ImageIcon size={15} /> Прикрепить картинку
          </button>
          <button className="btn-accent px-5 py-2 text-sm" disabled={busy} onClick={submit}>
            {busy ? 'Отправка…' : 'Отправить'}
          </button>
        </div>
      </div>
    </div>
  );
}
