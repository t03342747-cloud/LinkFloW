export type Section = 'chat' | 'teammates';
export type PostStatus = 'pending' | 'approved' | 'hidden';

export interface Profile {
  id: string;
  nickname: string;
  avatar: string;
  cover_image: string | null;
  cover_darken: number;
  status: 'new' | 'verified';
  is_admin: boolean;
  coins: number;
  streak: number;
  last_bonus_at: string | null;
  last_post_at: string | null;
  purchases: string[];
  cosmetics: {
    nicknameGradient?: string;
    avatarFrame?: string;
    badge?: string;
  };
  created_at: string;
}

export interface Thread {
  id: string;
  section: Section;
  game: string;
  title: string;
  body: string;
  image: string | null;
  game_rank: string | null;
  play_time: string | null;
  microphone: string | null;
  contact: string | null;
  status: PostStatus;
  author_id: string;
  created_at: string;
  author?: Profile;
}

export interface Comment {
  id: string;
  thread_id: string;
  parent_id: string | null;
  author_id: string;
  body: string;
  image: string | null;
  status: PostStatus;
  created_at: string;
  author?: Profile;
}

export const GAMES = [
  'CS2', 'Dota 2', 'Valorant', 'Minecraft', 'Roblox', 'Brawl Stars',
  'Genshin Impact', 'Fortnite', 'Apex Legends', 'GTA V', 'PUBG', 'Rust',
] as const;

export const RULES: string[] = [
  'Уважайте друг друга: оскорбления, угрозы и травля запрещены.',
  'Запрещён спам и флуд: не публикуйте бессмысленные сообщения и не создавайте одинаковые темы.',
  'Реклама сторонних сервисов без согласования с администрацией запрещена.',
  'Скам, фишинг и любые попытки обмана пользователей приведут к перманентной блокировке.',
  'Запрещена публикация NSFW-контента: изображений и текстов 18+.',
  'Токсичность в любой форме (пассивная агрессия, провокации) наказывается предупреждением.',
  'Новичкам запрещено создавать темы в разделе «Поиск тиммейтов» до 10 сообщений на форуме.',
  'Новичкам запрещено прикреплять изображения в темах до статуса «Проверенный».',
  'Ссылки на внешние ресурсы разрешены только в профиле и через медиа-хостинги (imgur, youtube).',
  'Сокращённые и скрытые ссылки (через редиректоры) запрещены.',
  'Запрещено выкладывать читы, макросы и любой софт, дающий нечестное преимущество.',
  'Запрещена публикация личных данных других пользователей (doxxing).',
  'Темы создавайте в правильном разделе и с осмысленным заголовком.',
  'Заголовок темы должен отражать её содержание: без «!!», CAPS-крика и кликбейта.',
  'Один вопрос — одна тема. Не дублируйте темы в разных разделах.',
  'Запрещено поднятие тем чаще одного раза в 24 часа.',
  'Мемы допустимы только в разделе «Общение» и только по игровой тематике.',
  'Анкета тиммейта должна быть заполнена полностью — неполные будут скрыты.',
  'Запрещено выдавать себя за администраторов и модераторов.',
  'Мультиаккаунты запрещены — один игрок, один аккаунт.',
  'Запрещены призывы к нарушению правил и обход блокировок.',
  'Споры с решениями модерации решаются только через обращение к администрации.',
  'Запрещено торговать аккаунтами, валютой и предметами за реальные деньги.',
  'Обход фильтра слов (звёздочки, замена букв) приравнивается к нарушению.',
  'Незнание правил не освобождает от ответственности. Администрация вправе менять правила.',
];
