import { useState } from 'react';
import { createPortal } from 'react-dom';
import { db_api, type Report } from '@/lib/db';
import { useSession, useUI } from '@/lib/store';
import { X, Flag } from 'lucide-react';

export function ReportModal({ targetType, targetId, onClose }: { targetType: 'thread' | 'comment'; targetId: string; onClose: () => void }) {
  const { profile } = useSession();
  const { pushToast } = useUI();
  const [reason, setReason] = useState<Report['reason'] | null>(null);
  const [text, setText] = useState('');

  const reasons: { id: Report['reason']; label: string }[] = [
    { id: 'spam', label: 'Спам' },
    { id: 'ads', label: 'Реклама' },
    { id: 'toxic', label: 'Токсичность и оскорбления' },
    { id: 'other', label: 'Другое' },
  ];

  const send = () => {
    if (!reason) return;
    db_api.addReport({
      target_type: targetType,
      target_id: targetId,
      reporter_id: profile?.id ?? 'anon',
      reason,
      comment_text: text.trim(),
    });
    pushToast({ kind: 'info', title: 'Жалоба отправлена', body: 'Модераторы разберутся' });
    onClose();
  };

  // рендерим поверх всего сайта: фон заблюрен, клики не проваливаются в карточки
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); onClose(); }}
    >
      <div
        className="card-base modal-in w-full max-w-xs p-5"
        style={{ borderRadius: 18 }}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-main flex items-center gap-2 text-sm"><Flag size={15} className="text-red-400" /> Пожаловаться</h3>
          <button onClick={(e) => { e.stopPropagation(); onClose(); }} className="text-dim hover:text-main"><X size={18} /></button>
        </div>
        <div className="space-y-1.5 mb-3">
          {reasons.map((r) => (
            <button
              key={r.id}
              className={`w-full text-left px-3.5 py-2 rounded-xl border text-xs transition-all ${reason === r.id ? 'border-accent bg-accent-soft text-main font-semibold' : 'border-soft text-dim hover:text-main'}`}
              onClick={(e) => { e.stopPropagation(); setReason(r.id); }}
            >
              {r.label}
            </button>
          ))}
        </div>
        <textarea
          className="input-field p-2.5 text-xs min-h-[60px] resize-none mb-3"
          placeholder="Комментарий (необязательно)…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onClick={(e) => e.stopPropagation()}
        />
        <button
          className="btn-accent w-full py-2.5 text-sm"
          disabled={!reason}
          onClick={(e) => { e.stopPropagation(); send(); }}
        >
          Отправить жалобу
        </button>
      </div>
    </div>,
    document.body
  );
}
