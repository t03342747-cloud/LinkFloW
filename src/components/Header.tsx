import { useEffect, useState } from 'react';
import { Link2, Sun, Moon, Wallet, User, LogOut, ShieldAlert } from 'lucide-react';
import { useSession } from '@/lib/store';
import { AuthModal } from './AuthModal';

export function Header({
  onOpenProfile,
  onOpenAdmin,
}: {
  onOpenProfile: () => void;
  onOpenAdmin: () => void;
}) {
  const { profile, setProfile } = useSession();
  const [theme, setTheme] = useState<'dark' | 'light'>(
    () => (localStorage.getItem('linkflow_theme') as 'dark' | 'light') || 'dark'
  );
  const [authOpen, setAuthOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light');
    localStorage.setItem('linkflow_theme', theme);
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'light' ? '#F8FAFC' : '#0B0D11');
  }, [theme]);

  return (
    <>
      <header
        className="sticky top-0 z-40 backdrop-blur-md border-b border-soft"
        style={{ background: 'color-mix(in srgb, var(--bg) 80%, transparent)' }}
      >
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Link2 size={22} className="text-accent shrink-0" />
            <span className="font-extrabold text-lg tracking-tight text-main truncate">
              Link<span className="text-accent">FloW</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {profile && (
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 card-base text-sm font-semibold">
                <Wallet size={15} className="text-yellow-400" />
                <span className="text-main">{profile.coins}</span>
                <span className="text-dim font-normal text-xs">LP</span>
              </div>
            )}

            <button
              className="p-2 rounded-xl border border-soft text-dim hover:text-main transition-colors"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Переключить тему"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            {profile ? (
              <div className="relative">
                <button
                  className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full border border-soft bg-card hover:border-accent transition-all"
                  onClick={() => setMenuOpen(!menuOpen)}
                >
                  <span
                    className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                    style={{
                      background: profile.cosmetics?.nicknameGradient || 'var(--accent)',
                      boxShadow: profile.cosmetics?.avatarFrame === 'neon' ? '0 0 8px 2px rgba(59,130,246,0.7)' : undefined,
                    }}
                  >
                    {profile.nickname[0]?.toUpperCase()}
                  </span>
                  <span className="text-xs font-semibold text-main hidden sm:block max-w-[90px] truncate">
                    {profile.nickname}
                  </span>
                </button>
                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                    <div className="absolute right-0 mt-2 z-20 card-base py-1.5 w-44 shadow-xl" style={{ borderRadius: 14 }}>
                      <button
                        className="w-full flex items-center gap-2 px-3.5 py-2 text-sm text-dim hover:text-main transition-colors"
                        onClick={() => { setMenuOpen(false); onOpenProfile(); }}
                      >
                        <User size={15} /> Профиль
                      </button>
                      {profile.is_admin && (
                        <button
                          className="w-full flex items-center gap-2 px-3.5 py-2 text-sm text-dim hover:text-main transition-colors"
                          onClick={() => { setMenuOpen(false); onOpenAdmin(); }}
                        >
                          <ShieldAlert size={15} /> Модерация
                        </button>
                      )}
                      <button
                        className="w-full flex items-center gap-2 px-3.5 py-2 text-sm text-red-400 hover:text-red-300 transition-colors"
                        onClick={() => { setProfile(null); setMenuOpen(false); }}
                      >
                        <LogOut size={15} /> Выйти
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <button className="btn-accent px-4 py-2 text-sm" onClick={() => setAuthOpen(true)}>
                Войти
              </button>
            )}
          </div>
        </div>
      </header>
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
    </>
  );
}
