import { useState } from 'react';
import { db_api } from '@/lib/db';
import { RULES } from '@/lib/types';
import { useUI } from '@/lib/store';
import { ScrollText, Check } from 'lucide-react';

export function RulesGate({ onAccept }: { onAccept: () => void }) {
  const [checked, setChecked] = useState(false);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="card-base modal-in w-full max-w-lg max-h-[85vh] flex flex-col p-6 sm:p-7" style={{ borderRadius: 22 }}>
        <div className="flex items-center gap-3 mb-2">
          <span className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}>
            <ScrollText size={22} />
          </span>
          <div>
            <h2 className="text-xl font-extrabold text-main leading-tight">Правила сообщества LinkFloW</h2>
            <p className="text-xs text-dim">Прочитайте перед входом на форум</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto my-4 pr-1 space-y-2.5">
          {RULES.map((rule, i) => (
            <div key={i} className="flex gap-3 text-sm leading-relaxed">
              <span className="shrink-0 w-6 h-6 rounded-full bg-accent-soft text-accent text-xs font-bold flex items-center justify-center mt-0.5">
                {i + 1}
              </span>
              <span className="text-main">{rule}</span>
            </div>
          ))}
        </div>

        <label className="flex items-center gap-2.5 cursor-pointer select-none py-3 border-t border-soft">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="w-4.5 h-4.5 accent-current"
            style={{ accentColor: 'var(--accent)', width: 18, height: 18 }}
          />
          <span className="text-sm text-main font-medium">Я прочитал и принимаю правила форума</span>
        </label>

        <button
          className="btn-accent w-full py-3 text-sm flex items-center justify-center gap-2"
          disabled={!checked}
          onClick={onAccept}
        >
          <Check size={16} /> Продолжить
        </button>
      </div>
    </div>
  );
}

export function RulesGateWrapper({ userId, onAccept }: { userId: string; onAccept?: () => void }) {
  const { pushToast } = useUI();
  return (
    <RulesGate
      onAccept={() => {
        db_api.acceptRules(userId);
        pushToast({ kind: 'info', title: 'Добро пожаловать на LinkFloW!' });
        onAccept?.();
      }}
    />
  );
}
