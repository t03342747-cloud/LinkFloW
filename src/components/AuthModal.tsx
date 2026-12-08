import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useSession, useUI } from '@/lib/store';
import type { Profile } from '@/lib/types';
import { X, Dices, ShieldCheck } from 'lucide-react';

function randCaptcha() {
  const a = 2 + Math.floor(Math.random() * 8);
  const b = 2 + Math.floor(Math.random() * 8);
  return { a, b, answer: a + b };
}

function genId() {
  return crypto.randomUUID();
}

export function AuthModal({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [nickname, setNickname] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cap, setCap] = useState(randCaptcha);
  const [capInput, setCapInput] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { setProfile } = useSession();
  const { pushToast } = useUI();

  const submit = async () => {
    setError('');
    if (mode === 'register') {
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(nickname)) {
        setError('Ник: 3–20 символов, латиница, цифры и _');
        return;
      }
      if (parseInt(capInput, 10) !== cap.answer) {
        setError('Капча решена неверно');
        setCap(randCaptcha());
        return;
      }
    }
    if (!email.trim() || !password.trim()) {
      setError('Введите email и пароль');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'register') {
        const { data: existing } = await supabase
          .from('profiles').select('id').eq('nickname', nickname).maybeSingle();
        if (existing) {
          setError('Этот никнейм уже занят');
          setBusy(false);
          return;
        }
        const newProfile = {
          id: genId(),
          nickname,
          password,
          avatar: '',
          status: 'new' as const,
          coins: 50,
          streak: 1,
          purchases: [] as string[],
          cosmetics: {},
        };
        const { data, error: insErr } = await supabase
          .from('profiles').insert(newProfile).select().single();
        if (insErr) throw insErr;
        setProfile(data as Profile);
        pushToast({ kind: 'coin', title: 'Добро пожаловать!', body: '+50 LinkPoints на счёт' });
        onClose();
      } else {
        const { data, error: selErr } = await supabase
          .from('profiles')
          .select('*')
          .or(`nickname.eq.${email},email.eq.${email}`)
          .maybeSingle();
        if (selErr) throw selErr;
        const prof = data as Profile | null;
        if (!prof || (prof as any).password !== password) {
          setError('Неверный ник/email или пароль');
          setBusy(false);
          return;
        }
        setProfile(prof);
        onClose();
      }
    } catch (e: any) {
      setError(e?.message || 'Что-то пошло не так');
    }
    setBusy(false);
  };

  const quickLogin = (provider: string) => {
    // Показываем форму регистрации с предзаполненным ником — аккаунт создаётся только после заполнения
    setMode('register');
    setEmail('');
    setPassword('');
    setNickname(`${provider.toLowerCase()}_user`);
    setError(`Быстрый вход через ${provider}: введите пароль и создайте аккаунт`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="card-base fade-up w-full max-w-sm p-6"
        style={{ borderRadius: 22 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-main">
            {mode === 'login' ? 'Вход' : 'Регистрация'}
          </h2>
          <button onClick={onClose} className="text-dim hover:text-main transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-3">
          {mode === 'register' && (
            <input
              className="input-field px-3.5 py-2.5 text-sm"
              placeholder="Никнейм"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
            />
          )}
          {mode === 'login' && (
            <input
              className="input-field px-3.5 py-2.5 text-sm"
              placeholder="Никнейм или email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
          {mode === 'register' && (
            <input
              className="input-field px-3.5 py-2.5 text-sm"
              placeholder="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
          <input
            className="input-field px-3.5 py-2.5 text-sm"
            placeholder="Пароль"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {mode === 'register' && (
            <div className="flex items-center gap-2">
              <div
                className="px-3 py-2.5 rounded-xl text-sm font-bold select-none tracking-wide"
                style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                title="Сколько будет a + b?"
              >
                {cap.a} + {cap.b} = ?
              </div>
              <input
                className="input-field px-3.5 py-2.5 text-sm flex-1"
                placeholder="Ответ"
                inputMode="numeric"
                value={capInput}
                onChange={(e) => setCapInput(e.target.value)}
              />
              <button
                className="p-2.5 rounded-xl border border-soft text-dim hover:text-main transition-colors"
                onClick={() => setCap(randCaptcha())}
                title="Другая капча"
              >
                <Dices size={16} />
              </button>
            </div>
          )}

          {error && (
            <div className="text-xs text-red-400 bg-red-500/10 rounded-xl px-3 py-2">{error}</div>
          )}

          <button className="btn-accent w-full py-2.5 text-sm" disabled={busy} onClick={submit}>
            {busy ? 'Подождите…' : mode === 'login' ? 'Войти' : 'Создать аккаунт'}
          </button>

          <div className="flex items-center gap-2 pt-1">
            {['Google', 'GitHub', 'VK'].map((p) => (
              <button
                key={p}
                disabled={busy}
                onClick={() => quickLogin(p)}
                className="flex-1 py-2 rounded-xl border border-soft text-xs font-medium text-dim hover:text-main hover:border-accent transition-all"
              >
                {p}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 pt-1 text-[11px] text-dim">
            <ShieldCheck size={12} />
            {mode === 'login' ? 'Нет аккаунта?' : 'Уже есть аккаунт?'}{' '}
            <button
              className="text-accent font-medium hover:underline"
              onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}
            >
              {mode === 'login' ? 'Зарегистрируйтесь' : 'Войдите'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
