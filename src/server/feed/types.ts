import type { NotificationKind } from '@/domain/api';

export interface PostRecord {
  id: string;
  /** null pentru o postare care nu e despre un eveniment. */
  slug: string | null;
  /** Id-ul contului sau „demo:<fan>” pentru postările inventate. */
  authorId: string;
  /** Grupul în care a fost scrisă; astfel de postări apar doar pe pagina grupului. */
  groupId?: string;
  text: string;
  stars: number | null;
  /** Lipsește la postările vechi, când biletul era obligatoriu. */
  verified?: boolean;
  /** Versiunile fotografiilor; imaginile stau separat. */
  photos?: string[];
  /** Postările vechi au o singură poză, ținută sub id-ul postării. */
  photo?: string;
  likes: string[];
  createdAt: string;
}

export interface CommentRecord {
  id: string;
  postId: string;
  authorId: string;
  text: string;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  kind: NotificationKind;
  actorId: string;
  postId?: string;
  slug?: string;
  points?: number;
  /** Pentru ce s-au primit punctele: photo, taste, city, public sau review. */
  reason?: string;
  read: boolean;
  createdAt: string;
}

export interface RewardCode {
  code: string;
  userId: string;
  percent: number;
  createdAt: string;
  /** Comanda plătită cu el; codul nu mai poate fi folosit. */
  usedBy?: string;
}

export interface PointsRecord {
  userId: string;
  /** Ce s-a acordat deja: cheie -> puncte. Cheile nu se repetă. */
  earned: Record<string, number>;
  spent: number;
  /** Cât s-a strâns azi din ce are plafon zilnic; se reia când se schimbă ziua. */
  daily?: { day: string; total: number; kinds: Record<string, number> };
}

/** Plafonul sub care trebuie să încapă o acordare: pe felul ei și pe toată ziua. */
export interface DailyLimit {
  /** YYYY-MM-DD, ora României. */
  day: string;
  kind: string;
  perKind: number;
  overall: number;
}

/** Firestore în realitate, memorie în teste și cu LOCAL_ACCOUNTS. */
export interface FeedStore {
  posts(slug?: string): Promise<PostRecord[]>;
  groupPosts(groupId: string): Promise<PostRecord[]>;
  post(id: string): Promise<PostRecord | undefined>;
  /** Creează postarea dacă nu există; folosit pentru cele demo. */
  ensurePost(post: PostRecord): Promise<void>;
  createPost(post: PostRecord): Promise<void>;
  /** Întoarce false dacă postarea are deja numărul maxim de poze sau a dispărut. */
  addPhoto(id: string, jpeg: Buffer, version: string): Promise<boolean>;
  photo(id: string, version: string): Promise<Buffer | undefined>;
  deletePost(id: string): Promise<void>;
  /** Întoarce noua stare: true dacă acum e apreciată. */
  toggleLike(id: string, userId: string): Promise<{ liked: boolean; likes: number } | undefined>;

  comments(postIds: string[]): Promise<CommentRecord[]>;
  ensureComment(comment: CommentRecord): Promise<void>;
  addComment(comment: CommentRecord): Promise<void>;

  notifications(userId: string): Promise<NotificationRecord[]>;
  notify(notification: NotificationRecord): Promise<void>;
  markRead(userId: string): Promise<void>;

  points(userId: string): Promise<PointsRecord>;
  /**
   * Acordă punctele o singură dată pe cheie, atomic, și întoarce câte s-au dat: 0 dacă cheia există deja
   * sau plafonul zilei e atins, mai puține dacă a rămas loc doar pentru o parte.
   */
  award(userId: string, key: string, points: number, limit?: DailyLimit): Promise<number>;
  /** Scade punctele și salvează codul, atomic; false dacă nu sunt destule. */
  redeem(code: RewardCode, cost: number): Promise<boolean>;
  rewardCode(code: string): Promise<RewardCode | undefined>;
  rewardCodes(userId: string): Promise<RewardCode[]>;
  useRewardCode(code: string, orderId: string): Promise<void>;

  /** La ștergerea contului: postările, comentariile, aprecierile, notificările și punctele lui. */
  removeUser(userId: string): Promise<void>;
}
