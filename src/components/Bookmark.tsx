import { db_api } from '@/lib/db';
import { useSession } from '@/lib/store';
import { Bookmark as BookmarkIcon } from 'lucide-react';

export function Bookmark({ threadId }: { threadId: string }) {
  const { profile, refreshProfile } = useSession();
  const saved = profile?.bookmarks.includes(threadId) ?? false;
  return (
    <button
      className={`flex items-center gap-1 transition-colors ${saved ? 'text-yellow-400' : 'hover:text-main'}`}
      title={saved ? 'Убрать из закладок' : 'Сохранить в закладки'}
      onClick={() => {
        if (!profile) return;
        db_api.toggleBookmark(profile.id, threadId);
        refreshProfile();
      }}
    >
      <BookmarkIcon size={13} fill={saved ? 'currentColor' : 'none'} /> {saved ? 'В закладках' : 'Сохранить'}
    </button>
  );
}
