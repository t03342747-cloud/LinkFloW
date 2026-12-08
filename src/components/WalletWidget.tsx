import { useEffect, useState } from 'react';
import { Coins, Gift, Sparkles, Palette, BadgeCheck, Crown, Store, Clock } from 'lucide-react';
import { useSession, useUI } from '@/lib/store';
import { supabase } from '@/lib/supabase';

const GOAL = 1000;

const SHOP_ITEMS = [
  { id: 'avatarFrame', title: 'Неоновая рамка аватара', price: 150, icon: Sparkles, grant: { avatarFrame: 'neon' } },
  { id: 'nicknameGradient', title: 'Градиентный ник', price: 250, icon: Palette, grant: { nicknameGradient: 'linear-gradient(90deg,#3B82F6,#6366F1)' } },
  { id: 'badge', title: 'Значок «Легенда»', price: 400, icon: BadgeCheck, grant: { badge: 'legend' } },
  { id: 'premium', title: 'Premium на 3 дня', price: 500, icon: Crown, grant: { badge: 'premium' } },
] as const;

function msUntilNextBonus(lastBonusAt: string | null): number {
  if (!lastBonusAt) return 0;
  const next = new Date(lastBonusAt).getTime() + 24 * 3600 * 1000;
  return Math.max(0, next - Date.now());
}

function fmt(ms: number) {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function WalletWidget() {
  const { profile, setProfile, refreshProfile } = useSession();
  const { pushToast } = useUI();
  const [remaining, setRemaining] = useState(msUntilNextBonus(profile?.last_bonus_at ?? null));
  const [shopOpen, setShopOpen] = useState(false);
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setRemaining(msUntilNextBonus(profile?.last_bonus_at ?? null)), 1000);
    return () => clearInterval(t);
  }, [profile?.last_bonus_at]);

  if (!profile) return null;

  const canClaim = remaining === 0;
  const progress = Math.min(100, (profile.coins % GOAL) / GOAL * 100);
  const toGoal = GOAL - (profile.coins % GOAL);

  const claim = async () => {
    if (!canClaim || claiming) return;
    setClaiming(true);
    const now = new Date().toISOString();
    const newStreak = profile.streak + 1;
    const streakBonus = newStreak >= 3 ? 10 : 0;
    const earned = 25 + streakBonus;

    const { data, error } = await supabase
      .from('profiles')
      .update({ coins: profile.coins + earned, last_bonus_at: now, streak: newStreak })
      .eq('id', profile.id)
      .select()
      .single();

    setClaiming(false);
    if (error || !data) {
      pushToast({ kind: 'error', title: 'Не удалось получить бонус', body: 'Попробуйте ещё раз' });
      return;
    }
    setProfile(data as any);
    if (streakBonus) {
      pushToast({ kind: 'coin', title: `Серия ${newStreak} дней!`, body: `+${earned} LinkPoints (включая +10 за серию)` });
    } else {
      pushToast({ kind: 'coin', title: 'Ежедневный бонус', body: `+${earned} LinkPoints` });
    }
  };

  const buy = async (item: typeof SHOP_ITEMS[number]) => {
    if (profile.coins < item.price) {
      pushToast({ kind: 'error', title: 'Не хватает LinkPoints', body: `Нужно ещё ${item.price - profile.coins} LP` });
      return;
    }
    if (item.id === 'premium' && profile.purchases.includes('premium')) {
      pushToast({ kind: 'info', title: 'Premium уже активен' });
      return;
    }
    const cosmetics = { ...profile.cosmetics, ...item.grant };
    const purchases = item.id === 'premium'
      ? profile.purchases
      : Array.from(new Set([...profile.purchases, item.id]));

    const { data, error } = await supabase
      .from('profiles')
      .update({ coins: profile.coins - item.price, cosmetics, purchases })
      .eq('id', profile.id)
      .select()
      .single();

    if (error || !data) {
      pushToast({ kind: 'error', title: 'Покупка не удалась' });
      return;
    }
    setProfile(data as any);
    pushToast({ kind: 'coin', title: 'Куплено!', body: item.title });
  };

  return (
    <div className="card-base p-4 overflow-hidden relative">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'linear-gradient(135deg, rgba(59,130,246,0.12), rgba(99,102,241,0.05))' }}
      />
      <div className="relative">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'var(--accent-soft)' }}>
              <Coins size={16} className="text-yellow-400" />
            </span>
            <div>
              <div className="text-xs text-dim">Копилка</div>
              <div className="text-lg font-extrabold text-main leading-none coin-pop" key={profile.coins}>
                {profile.coins} <span className="text-xs font-semibold text-dim">LP</span>
              </div>
            </div>
          </div>
          <button
            className="p-2 rounded-xl border border-soft text-dim hover:text-accent transition-colors"
            onClick={() => setShopOpen(!shopOpen)}
            title="Магазин наград"
          >
            <Store size={16} />
          </button>
        </div>

        <div className="mb-3">
          <div className="flex justify-between text-[11px] text-dim mb-1">
            <span>До цели {GOAL} LP</span>
            <span>ещё {toGoal} LP</span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${progress}%`, background: 'linear-gradient(90deg,#3B82F6,#6366F1)' }}
            />
          </div>
        </div>

        <button
          className="btn-accent w-full py-2.5 text-sm flex items-center justify-center gap-2"
          disabled={!canClaim || claiming}
          onClick={claim}
        >
          {canClaim ? (
            <><Gift size={15} /> {claiming ? 'Начисляем…' : 'Забрать ежедневный бонус'}</>
          ) : (
            <><Clock size={15} /> Через {fmt(remaining)}</>
          )}
        </button>

        {shopOpen && (
          <div className="mt-3 space-y-1.5 fade-up">
            <div className="text-xs font-semibold text-dim mb-1">Магазин наград</div>
            {SHOP_ITEMS.map((item) => {
              const owned = item.id !== 'premium' && profile.purchases.includes(item.id);
              return (
                <button
                  key={item.id}
                  onClick={() => buy(item)}
                  disabled={owned}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl border border-soft text-left hover:border-accent transition-all disabled:opacity-40"
                >
                  <item.icon size={15} className="text-accent shrink-0" />
                  <span className="text-xs font-medium text-main flex-1">{item.title}</span>
                  {owned ? (
                    <span className="text-[11px] text-dim">Есть</span>
                  ) : (
                    <span className="text-xs font-bold text-yellow-400">{item.price} LP</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
