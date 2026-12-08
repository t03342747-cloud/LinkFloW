import { useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useSession, useUI } from '@/lib/store';
import { GAMES, type Profile, type Thread, type Comment } from '@/lib/types';
import { WalletWidget } from './WalletWidget';
import { CoverEditor } from './CoverEditor';
import { X, Settings, BadgeCheck, Gamepad2, FileText, MessageSquare, Pencil, Coins } from 'lucide-react';

interface Props {
  profile: Profile;
  threads: Thread[];
  comments: Comment[];
  onClose: () => void;
}

export function ProfileModal({ profile: initial, threads, comments, onClose }: Props) {
  const { profile: me } = useSession();
  const { pushToast } = useUI();
  const [profile, setProfile] = useState(initial);
  const [editorOpen, setEditorOpen] = useState(false);
  const isMe = me?.id === profile.id;

  const myThreads = useMemo(() => threads.filter((t) => t.author_id === profile.id && t.status !== 'hidden'), [threads, profile.id]);
  const myComments = useMemo(() => comments.filter((c) => c.author_id === profile.id && c.status !== 'hidden'), [comments, profile.id]);
  const favGames = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of myThreads) counts.set(t.game, (counts.get(t.game) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g);
  }, [myThreads]);

  const saveCover = async (image: string, darken: number) => {
    const { data, error } = await supabase
      .from('profiles')
      .update({ cover_image: image, cover_darken: darken })
      .eq('id', profile.id)
      .select()
      .single();
    if (!error && data) {
      setProfile(data as Profile);
      useSession.getState().setProfile(data as Profile);
      pushToast({ kind: 'coin', title: 'Обложка обновлена' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm p-0 sm:p-4" onClick={onClose}>
      <div className="card-base fade-up w-full max-w-2xl mx-auto my-0 sm:my-8 sm:rounded-[22px] rounded-none overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="relative h-36 sm:h-44">
          {profile.cover_image ? (
            <img src={profile.cover_image} alt="" className="absolute inset-0 w-full h-full object-cover" />
          ) : (
            <div className="absolute inset-0" style={{ background: 'linear-gradient(120deg,#0f172a,#1e3a5f 60%,#3B82F6)' }} />
          )}
          <div className="absolute inset-0" style={{ background: `rgba(0,0,0,${profile.cover_darken / 100})` }} />
          <button onClick={onClose} className="absolute top-3 right-3 p-2 rounded-xl bg-black/40 text-white hover:bg-black/60 transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="px-5 sm:px-7 pb-6">
          <div className="flex items-end justify-between -mt-8 mb-4 relative z-10">
            <span
              className="w-20 h-20 rounded-full border-4 flex items-center justify-center text-2xl font-extrabold text-white shrink-0"
              style={{
                background: profile.cosmetics?.nicknameGradient || 'var(--accent)',
                borderColor: 'var(--card)',
                boxShadow: profile.cosmetics?.avatarFrame === 'neon' ? '0 0 14px 3px rgba(59,130,246,0.8)' : undefined,
              }}
            >
              {profile.nickname[0]?.toUpperCase()}
            </span>
            {isMe && (
              <button
                className="flex items-center gap-1.5 text-xs font-semibold text-dim hover:text-accent transition-colors px-3 py-2 rounded-xl border border-soft bg-card"
                onClick={() => setEditorOpen(true)}
              >
                <Pencil size={13} /> Изменить обложку профиля
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h2
              className="text-xl font-extrabold"
              style={{
                background: profile.cosmetics?.nicknameGradient,
                WebkitBackgroundClip: profile.cosmetics?.nicknameGradient ? 'text' : undefined,
                WebkitTextFillColor: profile.cosmetics?.nicknameGradient ? 'transparent' : undefined,
              }}
            >
              {profile.nickname}
            </h2>
            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${profile.status === 'verified' ? 'bg-accent-soft text-accent' : 'bg-yellow-500/10 text-yellow-500'}`}>
              {profile.status === 'verified' ? 'Проверенный' : 'Новичок'}
            </span>
            {profile.cosmetics?.badge === 'crown' && <span className="text-sm" title="Админ">👑</span>}
            {profile.cosmetics?.badge === 'legend' && <span className="text-sm" title="Легенда">🏅</span>}
          </div>

          <div className="grid grid-cols-3 gap-2 my-4">
            <div className="card-base p-3 text-center">
              <FileText size={15} className="text-accent mx-auto mb-1" />
              <div className="font-bold text-main">{myThreads.length}</div>
              <div className="text-[11px] text-dim">тем</div>
            </div>
            <div className="card-base p-3 text-center">
              <MessageSquare size={15} className="text-accent mx-auto mb-1" />
              <div className="font-bold text-main">{myComments.length}</div>
              <div className="text-[11px] text-dim">ответов</div>
            </div>
            <div className="card-base p-3 text-center">
              <Coins size={15} className="text-yellow-400 mx-auto mb-1" />
              <div className="font-bold text-main">{profile.coins}</div>
              <div className="text-[11px] text-dim">LinkPoints</div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap mb-4">
            <Gamepad2 size={14} className="text-dim" />
            {favGames.length > 0 ? favGames.map((g) => (
              <span key={g} className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-accent-soft text-accent">{g}</span>
            )) : (
              <span className="text-xs text-dim">Пока нет любимых игр</span>
            )}
          </div>

          {isMe && <WalletWidget />}

          {isMe && (
            <div className="text-[11px] text-dim mt-4 flex items-center gap-1.5">
              <Settings size={11} />
              Статус «Проверенный» даётся за активность на форуме.
              <BadgeCheck size={11} className="text-accent" />
            </div>
          )}
        </div>
      </div>

      {editorOpen && (
        <CoverEditor
          initialImage={profile.cover_image}
          initialDarken={profile.cover_darken}
          onSave={saveCover}
          onClose={() => setEditorOpen(false)}
        />
      )}
    </div>
  );
}
