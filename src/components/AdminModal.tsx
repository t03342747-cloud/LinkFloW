import { useState } from 'react';
import { db_api, SUPPORT_USER_ID, type User, type Thread, type Comment, type Report } from '@/lib/db';
import { useSession, useUI } from '@/lib/store';
import { X, ShieldAlert, Check, Trash2, Flag, RefreshCw, Mail } from 'lucide-react';

interface Props {
  threads: Thread[];
  comments: Comment[];
  profiles: Map<string, User>;
  onClose: () => void;
}

export function AdminModal({ threads, comments, profiles, onClose }: Props) {
  const { profile, setProfile } = useSession();
  const { pushToast } = useUI();
  const [tab, setTab] = useState<'queue' | 'reports' | 'support'>('queue');
  const [, force] = useState(0);
  const [checking, setChecking] = useState(false);
  const db = db_api.all();

  const refresh = () => force((n) => n + 1);

  const pendingAll = threads.length + comments.length;
  const openReports = db.reports.filter((r) => !r.resolved);

  const hideAndNotify = (type: 'thread' | 'comment', post: Thread | Comment, verdict: string) => {
    const title = type === 'thread' ? (post as Thread).title : '';
    if (type === 'thread') db_api.updateThread(post.id, { status: 'hidden' });
    else db_api.updateComment(post.id, { status: 'hidden' });
    const author = db.users.find((u) => u.id === post.author_id);
    if (author) {
      const themeName = type === 'thread' ? title : 'ваш комментарий';
      db_api.sendDm(
        SUPPORT_USER_ID,
        author.id,
        `Привет! Твоё сообщение в теме "${title || themeName}" скрыто на проверку, так как система обнаружила в нём злые слова / нарушение правил. Пожалуйста, общайся дружелюбнее, чтобы не получить бан`
      );
    }
    db_api.addModLog(type, post.id, verdict);
  };

  const moderate = (type: 'thread' | 'comment', id: string, approve: boolean) => {
    const post = type === 'thread'
      ? threads.find((t) => t.id === id)
      : comments.find((c) => c.id === id);
    if (!post) return;
    if (approve) {
      if (type === 'thread') db_api.updateThread(id, { status: 'approved' });
      else db_api.updateComment(id, { status: 'approved' });
      db_api.addModLog(type, id, 'ok');
      pushToast({ kind: 'info', title: 'Одобрено' });
    } else {
      hideAndNotify(type, post, 'rejected');
      pushToast({ kind: 'info', title: 'Удалено', body: 'Автор получил уведомление в ЛС' });
    }
    refresh();
  };

  const checkNow = async () => {
    setChecking(true);
    const oldest = threads[0] ?? comments[0];
    if (oldest) {
      try {
        const text = 'title' in oldest ? `${(oldest as Thread).title}. ${(oldest as Thread).body}` : (oldest as Comment).body;
        const resp = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/moderate-post`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        });
        const json = await resp.json().catch(() => null);
        const verdict: string = json?.verdict ?? 'error';
        const type: 'thread' | 'comment' = 'title' in oldest ? 'thread' : 'comment';        if (verdict === 'ok') {
          if (type === 'thread') db_api.updateThread(oldest.id, { status: 'approved' });
          else db_api.updateComment(oldest.id, { status: 'approved' });
        } else {
          hideAndNotify(type, oldest, verdict);
        }
        db_api.addModLog(type, oldest.id, verdict);
        pushToast({ kind: 'info', title: 'Проверено ИИ', body: `Вердикт: ${verdict}` });
      } catch {
        pushToast({ kind: 'error', title: 'ИИ недоступен', body: 'Попробуйте позже' });
      }
    }
    setChecking(false);
    refresh();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm p-0 sm:p-4" onClick={onClose}>
      <div className="card-base fade-up w-full max-w-2xl mx-auto my-0 sm:my-8 sm:rounded-[22px] rounded-none p-5 sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-extrabold text-main flex items-center gap-2">
            <ShieldAlert size={20} className="text-yellow-500" /> Панель модератора
          </h2>
          <button onClick={onClose} className="text-dim hover:text-main"><X size={20} /></button>
        </div>

        <div className="flex gap-2 mb-5">
          <button className={`chip px-3 py-1.5 text-xs ${tab === 'queue' ? 'active' : ''}`} onClick={() => setTab('queue')}>
            Очередь ({pendingAll})
          </button>
          <button className={`chip px-3 py-1.5 text-xs ${tab === 'reports' ? 'active' : ''}`} onClick={() => setTab('reports')}>
            Жалобы ({openReports.length})
          </button>
          <button className={`chip px-3 py-1.5 text-xs ${tab === 'support' ? 'active' : ''}`} onClick={() => setTab('support')}>
            <Mail size={12} className="inline mr-1" /> Техподдержка
          </button>
        </div>

        {tab === 'queue' && (
          <>
            <button className="btn-accent w-full py-2.5 text-sm mb-4 flex items-center justify-center gap-2" disabled={checking} onClick={checkNow}>
              <RefreshCw size={14} className={checking ? 'animate-spin' : ''} />
              {checking ? 'Спрашиваем ИИ…' : 'Проверить сейчас'}
            </button>
            {threads.length === 0 && comments.length === 0 && (
              <div className="text-sm text-dim py-8 text-center">Очередь пуста — все посты проверены.</div>
            )}
            <div className="space-y-4">
              {threads.map((t) => (
                <QueueCard
                  key={t.id}
                  label={`ТЕМА · ${t.status === 'hidden' ? 'скрыта ИИ' : 'на проверке'}`}
                  author={profiles.get(t.author_id)?.nickname ?? '—'}
                  title={t.title}
                  body={t.body}
                  onApprove={() => moderate('thread', t.id, true)}
                  onDelete={() => moderate('thread', t.id, false)}
                />
              ))}
              {comments.map((c) => (
                <QueueCard
                  key={c.id}
                  label={`КОММЕНТАРИЙ · ${c.status === 'hidden' ? 'скрыт ИИ' : 'на проверке'}`}
                  author={profiles.get(c.author_id)?.nickname ?? '—'}
                  title={null}
                  body={c.body}
                  onApprove={() => moderate('comment', c.id, true)}
                  onDelete={() => moderate('comment', c.id, false)}
                />
              ))}
            </div>
          </>
        )}

        {tab === 'reports' && (
          <div className="space-y-3">
            {openReports.length === 0 && <div className="text-sm text-dim py-8 text-center">Открытых жалоб нет.</div>}
            {openReports.map((r) => (
              <ReportCard key={r.id} report={r} profiles={profiles} onResolve={() => { db_api.resolveReport(r.id); refresh(); }} />
            ))}
          </div>
        )}

        {tab === 'support' && <SupportTab me={profile as User} refresh={refresh} />}
      </div>
    </div>
  );
}

function QueueCard({ label, author, title, body, onApprove, onDelete }: {
  label: string; author: string; title: string | null; body: string; onApprove: () => void; onDelete: () => void;
}) {
  return (
    <div className="card-base p-4">
      <div className="text-[11px] font-bold text-yellow-500 mb-1.5">{label}</div>
      <div className="text-xs text-dim">{author}</div>
      {title && <div className="font-bold text-main text-sm mt-0.5">{title}</div>}
      <p className="text-xs text-dim mt-1 line-clamp-3">{body}</p>
      <div className="flex gap-2 mt-3">
        <button className="btn-accent px-4 py-1.5 text-xs flex items-center gap-1" onClick={onApprove}><Check size={13} /> Одобрить</button>
        <button className="px-4 py-1.5 text-xs rounded-xl border border-red-500/30 text-red-400 flex items-center gap-1" onClick={onDelete}><Trash2 size={13} /> Удалить</button>
      </div>
    </div>
  );
}

function ReportCard({ report, profiles, onResolve }: { report: Report; profiles: Map<string, User>; onResolve: () => void }) {
  const db = db_api.all();
  const target = report.target_type === 'thread'
    ? db.threads.find((t) => t.id === report.target_id)
    : db.comments.find((c) => c.id === report.target_id);
  const reasonLabels: Record<Report['reason'], string> = {
    spam: 'Спам', ads: 'Реклама', toxic: 'Токсичность и оскорбления', other: 'Другое',
  };
  return (
    <div className="card-base p-4">
      <div className="flex items-center gap-2 mb-1.5">
        <Flag size={13} className="text-red-400" />
        <span className="text-[11px] font-bold text-red-400">{reasonLabels[report.reason]}</span>
        <span className="text-[11px] text-dim ml-auto">
          {profiles.get(report.reporter_id)?.nickname ?? '—'} → {report.target_type === 'thread' ? 'тема' : 'комментарий'}
        </span>
      </div>
      <p className="text-sm text-main">{target?.body?.slice(0, 200) ?? 'Содержимое удалено'}</p>
      {report.comment_text && <p className="text-xs text-dim mt-1">Комментарий: {report.comment_text}</p>}
      <button className="btn-accent px-4 py-1.5 text-xs mt-3" onClick={onResolve}>Закрыть жалобу</button>
    </div>
  );
}

function SupportTab({ me, refresh }: { me: User; refresh: () => void }) {
  const db = db_api.all();
  const dialogs = db_api.supportDialogs().filter((d) => d.userId !== SUPPORT_USER_ID);
  const [peerId, setPeerId] = useState<string | null>(dialogs[0]?.userId ?? null);
  const [text, setText] = useState('');
  const peer = db.users.find((u) => u.id === peerId) ?? null;

  const messages = peer
    ? db.dms.filter((m) => m.dialog_key === db_api.dmDialogKey(me.id, peer.id)).sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at))
    : [];

  const reply = () => {
    if (!peer || !text.trim()) return;
    db_api.sendDm(me.id, peer.id, text.trim());
    setText('');
    refresh();
  };

  return (
    <div className="flex gap-3" style={{ height: 380 }}>
      <div className="w-40 overflow-y-auto border-r border-soft pr-1">
        {dialogs.map((d) => {
          const u = db.users.find((x) => x.id === d.userId);
          if (!u) return null;
          return (
            <button key={u.id} className={`w-full text-left px-2.5 py-2 rounded-xl text-xs transition-colors ${peerId === u.id ? 'bg-accent-soft text-main' : 'text-dim hover:text-main'}`} onClick={() => setPeerId(u.id)}>
              <div className="font-bold truncate">{u.nickname}</div>
              <div className="text-[10px] truncate opacity-70">{d.last.body.slice(0, 40)}</div>
            </button>
          );
        })}
        {dialogs.length === 0 && <div className="text-xs text-dim p-3">Обращений нет</div>}
      </div>
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex-1 overflow-y-auto space-y-2 p-1">
          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.from_id === me.id ? 'justify-end' : 'justify-start'}`}>
              <div className="max-w-[85%] px-3 py-1.5 rounded-2xl text-xs" style={m.from_id === me.id ? { background: 'var(--user-accent, var(--accent))', color: '#fff' } : { background: 'var(--card-hover)', color: 'var(--text)' }}>
                {m.body}
              </div>
            </div>
          ))}
          {!peer && <div className="text-xs text-dim text-center py-8">Выберите обращение</div>}
        </div>
        {peer && (
          <div className="flex gap-2 pt-2">
            <input className="input-field px-3 py-2 text-xs flex-1" placeholder="Ответ от Техподдержки…" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && reply()} />
            <button className="btn-accent px-3 text-xs" onClick={reply}>Ответить</button>
          </div>
        )}
      </div>
    </div>
  );
}
