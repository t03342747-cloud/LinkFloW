import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useSession, useUI } from '@/lib/store';
import type { Comment, Profile, Section, Thread } from '@/lib/types';
import { Header } from '@/components/Header';
import { WalletWidget } from '@/components/WalletWidget';
import { ThreadCard } from '@/components/ThreadCard';
import { ThreadModal } from '@/components/ThreadModal';
import { NewThreadModal } from '@/components/NewThreadModal';
import { ProfileModal } from '@/components/ProfileModal';
import { AuthModal } from '@/components/AuthModal';
import { Toasts } from '@/components/Toasts';
import { RULES, GAMES } from '@/lib/types';
import { MessageSquare, Users, ScrollText, Plus, ShieldAlert, Check, Trash2, Scroll } from 'lucide-react';

type Tab = Section | 'rules';
type View =
  | { v: 'feed' }
  | { v: 'thread'; thread: Thread }
  | { v: 'profile'; profile: Profile }
  | { v: 'admin' };

export default function App() {
  const { profile, refreshProfile } = useSession();
  const { pushToast } = useUI();
  const [tab, setTab] = useState<Tab>('chat');
  const [gameFilter, setGameFilter] = useState<string | null>(null);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [profiles, setProfiles] = useState<Map<string, Profile>>(new Map());
  const [view, setView] = useState<View>({ v: 'feed' });
  const [loading, setLoading] = useState(true);
  const [newThreadOpen, setNewThreadOpen] = useState(false);

  const loadAll = useCallback(async () => {
    const [tRes, cRes, pRes] = await Promise.all([
      supabase.from('threads').select('*').order('created_at', { ascending: false }),
      supabase.from('comments').select('*').order('created_at', { ascending: true }),
      supabase.from('profiles').select('*'),
    ]);
    if (tRes.data) setThreads(tRes.data as Thread[]);
    if (cRes.data) setComments(cRes.data as Comment[]);
    if (pRes.data) {
      const map = new Map<string, Profile>();
      for (const p of pRes.data as Profile[]) map.set(p.id, p);
      setProfiles(map);
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  // listen for moderation results to refresh statuses
  useEffect(() => {
    const handler = () => { loadAll(); refreshProfile(); };
    window.addEventListener('linkflow_moderated', handler);
    return () => window.removeEventListener('linkflow_moderated', handler);
  }, [loadAll, refreshProfile]);

  // background AI moderation queue processor: oldest pending first, every 48s
  useEffect(() => {
    const tick = async () => {
      const pendingThreads = threads.filter((t) => t.status === 'pending');
      const pendingComments = comments.filter((c) => c.status === 'pending');
      const oldestThread = pendingThreads[pendingThreads.length - 1];
      const oldestComment = pendingComments[pendingComments.length - 1];
      const oldest = !oldestThread ? oldestComment
        : !oldestComment ? oldestThread
        : (new Date(oldestThread.created_at) < new Date(oldestComment.created_at) ? oldestThread : oldestComment);
      if (!oldest) return;
      const isThread = 'section' in oldest;
      const text = isThread ? `${oldest.title}. ${oldest.body}` : oldest.body;
      try {
        const resp = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/moderate-post`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}` },
          body: JSON.stringify({ text }),
        });
        const json = await resp.json().catch(() => null);
        const verdict: string = json?.verdict ?? 'error';
        if (verdict === 'ok') {
          await supabase.from(isThread ? 'threads' : 'comments').update({ status: 'approved' }).eq('id', oldest.id);
        } else {
          await supabase.from(isThread ? 'threads' : 'comments').update({ status: 'hidden' }).eq('id', oldest.id);
        }
        await supabase.from('moderation_log').insert({
          post_type: isThread ? 'thread' : 'comment', post_id: oldest.id, verdict,
        });
        loadAll();
      } catch {
        // network error: leave pending for the next cycle
      }
    };
    const iv = setInterval(tick, 48_000);
    return () => clearInterval(iv);
  }, [threads, comments, loadAll]);

  const withAuthor = (t: Thread): Thread => ({ ...t, author: profiles.get(t.author_id) });

  const visibleThreads = useMemo(() => {
    const me = profile;
    return threads
      .filter((t) => t.status === 'approved' || (me && (t.author_id === me.id || me.is_admin)))
      .filter((t) => t.section === tab)
      .filter((t) => !gameFilter || t.game === gameFilter)
      .sort((a, b) => {
        const aPrem = profiles.get(a.author_id)?.purchases.includes('premium') ? 1 : 0;
        const bPrem = profiles.get(b.author_id)?.purchases.includes('premium') ? 1 : 0;
        if (aPrem !== bPrem) return bPrem - aPrem;
        return +new Date(b.created_at) - +new Date(a.created_at);
      })
      .map(withAuthor);
  }, [threads, tab, gameFilter, profiles, profile]);

  const pendingPosts = useMemo(
    () => threads.filter((t) => t.status === 'pending' || t.status === 'hidden').map(withAuthor),
    [threads, profiles]
  );

  const commentCount = useCallback(
    (threadId: string) => comments.filter((c) => c.thread_id === threadId && c.status !== 'hidden').length,
    [comments]
  );

  const openProfile = (p: Profile) => setView({ v: 'profile', profile: p });
  const closeView = () => setView({ v: 'feed' });

  const tabs: { id: Tab; label: string; icon: any }[] = [
    { id: 'chat', label: 'Общение', icon: MessageSquare },
    { id: 'teammates', label: 'Поиск тиммейтов', icon: Users },
    { id: 'rules', label: 'Правила', icon: ScrollText },
  ];

  return (
    <div className="min-h-screen bg-app">
      <Header onOpenProfile={() => profile && openProfile(profile)} onOpenAdmin={() => setView({ v: 'admin' })} />

      <main className="max-w-6xl mx-auto px-4 py-5">
        {/* section tabs */}
        <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              className={`chip flex items-center gap-1.5 px-4 py-2 text-sm font-medium ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              <t.icon size={14} /> {t.label}
            </button>
          ))}
        </div>

        {tab !== 'rules' && (
          <>
            {/* game chips */}
            <div className="flex gap-1.5 overflow-x-auto pb-2 mb-5">
              <button className={`chip px-3 py-1.5 text-xs ${gameFilter === null ? 'active' : ''}`} onClick={() => setGameFilter(null)}>
                Все игры
              </button>
              {GAMES.map((g) => (
                <button key={g} className={`chip px-3 py-1.5 text-xs ${gameFilter === g ? 'active' : ''}`} onClick={() => setGameFilter(g === gameFilter ? null : g)}>
                  {g}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-5 items-start">
              <div className="space-y-3 min-w-0">
                <button
                  className="btn-accent w-full sm:w-auto px-5 py-2.5 text-sm flex items-center justify-center gap-2"
                  onClick={() => (profile ? setNewThreadOpen(true) : pushToast({ kind: 'error', title: 'Сначала войдите', body: 'Регистрация занимает 10 секунд' }))}
                >
                  <Plus size={16} />
                  {tab === 'teammates' ? 'Найти тиммейтов' : 'Создать тему'}
                </button>

                {loading ? (
                  <div className="text-sm text-dim py-12 text-center">Загружаем форум…</div>
                ) : visibleThreads.length === 0 ? (
                  <div className="text-sm text-dim py-12 text-center card-base">
                    Тем пока нет — станьте первым!
                  </div>
                ) : (
                  visibleThreads.map((t) => (
                    <ThreadCard
                      key={t.id}
                      thread={t}
                      commentCount={commentCount(t.id)}
                      premium={profiles.get(t.author_id)?.purchases.includes('premium') ?? false}
                      onOpen={() => setView({ v: 'thread', thread: t })}
                    />
                  ))
                )}
              </div>

              <aside className="space-y-4 lg:sticky lg:top-20 hidden lg:block">
                {profile ? (
                  <WalletWidget />
                ) : (
                  <div className="card-base p-4 text-sm text-dim">
                    Войдите, чтобы копить LinkPoints и получать ежедневные бонусы.
                  </div>
                )}
                <div className="card-base p-4">
                  <div className="flex items-center gap-2 mb-2 text-sm font-bold text-main">
                    <Scroll size={15} className="text-accent" /> Кратко о форуме
                  </div>
                  <p className="text-xs text-dim leading-relaxed">
                    LinkFloW — сообщество геймеров: обсуждайте игры, ищите тиммейтов и копите LinkPoints за активность.
                    Соблюдайте правила раздела «Правила».
                  </p>
                </div>
              </aside>
            </div>

            {/* mobile wallet */}
            {profile && (
              <div className="lg:hidden mt-5">
                <WalletWidget />
              </div>
            )}
          </>
        )}

        {tab === 'rules' && (
          <div className="card-base p-5 sm:p-7 max-w-3xl mx-auto">
            <h2 className="text-xl font-extrabold text-main mb-1">Правила сообщества</h2>
            <p className="text-xs text-dim mb-5">25 правил LinkFloW. Незнание правил не освобождает от ответственности.</p>
            <ol className="space-y-2.5">
              {RULES.map((rule, i) => (
                <li key={i} className="flex gap-3 text-sm leading-relaxed">
                  <span className="shrink-0 w-6 h-6 rounded-full bg-accent-soft text-accent text-xs font-bold flex items-center justify-center mt-0.5">
                    {i + 1}
                  </span>
                  <span className="text-main">{rule}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </main>

      {/* views */}
      {view.v === 'thread' && view.thread && (
        <ThreadModal
          thread={view.thread}
          comments={comments}
          onOpenProfile={openProfile}
          onClose={closeView}
        />
      )}
      {view.v === 'profile' && view.profile && (
        <ProfileModal profile={view.profile} threads={threads} comments={comments} onClose={closeView} />
      )}
      {view.v === 'admin' && profile?.is_admin && (
        <AdminModal
          threads={pendingPosts}
          comments={comments.filter((c) => c.status === 'pending' || c.status === 'hidden').map((c: any) => ({ ...c, author: profiles.get(c.author_id) }))}
          profiles={profiles}
          onClose={closeView}
        />
      )}

      {newThreadOpen && (
        <NewThreadModal initialSection={tab === 'teammates' ? 'teammates' : 'chat'} onClose={() => { setNewThreadOpen(false); loadAll(); }} />
      )}

      <Toasts />
    </div>
  );
}

function AdminModal({
  threads, comments, profiles, onClose,
}: {
  threads: Thread[];
  comments: Comment[];
  profiles: Map<string, Profile>;
  onClose: () => void;
}) {
  const { pushToast } = useUI();

  const moderate = async (type: 'thread' | 'comment', id: string, approve: boolean) => {
    await supabase.from(type === 'thread' ? 'threads' : 'comments')
      .update({ status: approve ? 'approved' : 'hidden' })
      .eq('id', id);
    if (!approve) {
      await supabase.from(type === 'thread' ? 'threads' : 'comments').delete().eq('id', id);
    }
    pushToast({ kind: 'info', title: approve ? 'Одобрено' : 'Удалено' });
    window.dispatchEvent(new CustomEvent('linkflow_moderated', { detail: {} }));
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm p-0 sm:p-4" onClick={onClose}>
      <div className="card-base fade-up w-full max-w-2xl mx-auto my-0 sm:my-8 sm:rounded-[22px] rounded-none p-5 sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-extrabold text-main flex items-center gap-2">
            <ShieldAlert size={20} className="text-yellow-500" /> Модерация (Админ)
          </h2>
          <button onClick={onClose} className="text-dim hover:text-main">Закрыть</button>
        </div>

        {threads.length === 0 && comments.length === 0 && (
          <div className="text-sm text-dim py-10 text-center">Очередь пуста — все посты проверены.</div>
        )}

        <div className="space-y-4">
          {threads.map((t) => (
            <div key={t.id} className="card-base p-4">
              <div className="text-[11px] font-bold text-yellow-500 mb-1.5">ТЕМА · {t.status === 'hidden' ? 'скрыта ИИ' : 'на проверке'}</div>
              <div className="font-bold text-main text-sm">{t.title}</div>
              <p className="text-xs text-dim mt-1 line-clamp-3">{t.body}</p>
              <div className="flex gap-2 mt-3">
                <button className="btn-accent px-4 py-1.5 text-xs flex items-center gap-1" onClick={() => moderate('thread', t.id, true)}>
                  <Check size={13} /> Одобрить
                </button>
                <button className="px-4 py-1.5 text-xs rounded-xl border border-red-500/30 text-red-400 flex items-center gap-1" onClick={() => moderate('thread', t.id, false)}>
                  <Trash2 size={13} /> Удалить
                </button>
              </div>
            </div>
          ))}
          {comments.map((c) => (
            <div key={c.id} className="card-base p-4">
              <div className="text-[11px] font-bold text-yellow-500 mb-1.5">КОММЕНТАРИЙ · {c.status === 'hidden' ? 'скрыт ИИ' : 'на проверке'}</div>
              <div className="text-xs text-dim">{profiles.get(c.author_id)?.nickname}</div>
              <p className="text-sm text-main mt-1">{c.body}</p>
              <div className="flex gap-2 mt-3">
                <button className="btn-accent px-4 py-1.5 text-xs flex items-center gap-1" onClick={() => moderate('comment', c.id, true)}>
                  <Check size={13} /> Одобрить
                </button>
                <button className="px-4 py-1.5 text-xs rounded-xl border border-red-500/30 text-red-400 flex items-center gap-1" onClick={() => moderate('comment', c.id, false)}>
                  <Trash2 size={13} /> Удалить
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
