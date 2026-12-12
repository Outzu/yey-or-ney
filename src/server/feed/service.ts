import { randomBytes, randomInt } from 'node:crypto';
import { DEMO_COMMENTS, DEMO_POSTS } from '@/data/feed';
import type {
  FeedAuthor, FeedData, FeedEventGroup, FeedPost, NotificationData, RewardsData,
} from '@/domain/api';
import {
  EARN, momentOf, PROFILE_STEPS, REWARD_PREFIX, REWARDS, rewardFor, WRITE_LIMIT, type EarnKind,
} from '@/domain/feed';
import { CODE_ALPHABET } from '@/domain/group';
import type { Promo } from '@/domain/sales';
import type { UserRecord } from '../accounts/types';
import { findEvent, listAllEvents } from '../catalog';
import { fanPhoto, userPhoto } from '../photos';
import { listFans } from '../preferences';
import type { FeedStore, PostRecord } from './types';

/** Câte postări arată feed-ul; prototipul nu are paginare. */
const SHOWN = 100;
const DEMO = 'demo:';

export type FeedError = 'no-event' | 'not-started' | 'too-many';

const newId = () => randomBytes(9).toString('base64url');
const today = (now: number) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest' }).format(now);

const STEP_DONE: Record<(typeof PROFILE_STEPS)[number], (user: UserRecord) => boolean> = {
  photo: (user) => !!user.photo,
  taste: (user) => Object.keys(user.taste).length > 0,
  city: (user) => !!user.city,
  public: (user) => user.isPublic,
};

export class Feed {
  private seeded?: Promise<void>;
  private readonly writes = new Map<string, number[]>();

  constructor(
    private readonly store: FeedStore,
    private readonly users: (ids: string[]) => Promise<UserRecord[]>,
    /** Evenimentele pentru care utilizatorul are bilete plătite. Vine din vânzări, pe server. */
    private readonly ticketsOf: (userId: string) => Promise<string[]>,
    private readonly now: () => number = Date.now,
  ) {}

  async view(viewer: UserRecord | undefined, slug?: string): Promise<FeedData> {
    await this.seed();
    if (viewer) await this.syncProfile(viewer);
    const posts = (await this.store.posts(slug)).slice(0, SHOWN);
    const comments = await this.store.comments(posts.map((post) => post.id));
    const authors = await this.authors([...posts, ...comments].map((item) => item.authorId));
    const tickets = new Set(viewer ? await this.ticketsOf(viewer.id) : []);

    const all = await listAllEvents();
    const bySlug = new Map(all.map((event) => [event.slug, event]));

    const events: FeedEventGroup[] = [];
    for (const post of posts) {
      const event = post.slug === null ? undefined : bySlug.get(post.slug);
      if (post.slug !== null && !event) continue;
      const shown: FeedPost = {
        id: post.id,
        slug: post.slug,
        author: authors(post.authorId),
        isMine: post.authorId === viewer?.id,
        text: post.text,
        stars: post.stars,
        verified: !!event && !post.authorId.startsWith(DEMO) && (post.verified ?? true),
        moment: event ? momentOf(today(Date.parse(post.createdAt)), event) : null,
        photos: (post.photos ?? (post.photo ? [post.photo] : [])).map((v) => `/api/feed/posts/${post.id}/photo?v=${v}`),
        likes: post.likes.length,
        liked: !!viewer && post.likes.includes(viewer.id),
        comments: comments
          .filter((comment) => comment.postId === post.id)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
          .map((comment) => ({
            id: comment.id, author: authors(comment.authorId), text: comment.text, createdAt: comment.createdAt,
          })),
        createdAt: post.createdAt,
      };
      // Evenimentele stau fiecare la un loc; postările fără eveniment rămân la rândul lor, după dată.
      const last = events.at(-1);
      const group = event ? events.find((other) => other.slug === event.slug) : last?.slug === null ? last : undefined;
      if (group) group.posts.push(shown);
      else {
        // Câte o recenzie de om: postările vin de la cea mai nouă, deci contează ultima părere.
        const latest = new Map<string, number>();
        for (const other of event ? posts : []) {
          if (other.slug === event!.slug && other.stars && !latest.has(other.authorId)) latest.set(other.authorId, other.stars);
        }
        const stars = [...latest.values()];
        events.push({
          slug: event?.slug ?? null,
          title: event?.title ?? '',
          startDate: event?.startDate ?? '',
          endDate: event?.endDate ?? '',
          average: stars.length ? Math.round((10 * stars.reduce((a, b) => a + b, 0)) / stars.length) / 10 : null,
          reviews: stars.length,
          posts: [shown],
        });
      }
    }

    const day = today(this.now());
    const rank = (event: { slug: string; endDate: string }) => (tickets.has(event.slug) ? 0 : event.endDate >= day ? 1 : 2);
    const filtered = slug ? bySlug.get(slug) : undefined;
    return {
      event: filtered ? { slug: filtered.slug, title: filtered.title } : null,
      events,
      postable: viewer
        ? [...all]
            .sort((a, b) => rank(a) - rank(b) || a.startDate.localeCompare(b.startDate))
            .map((event) => ({ slug: event.slug, title: event.title, reviewable: event.startDate <= day }))
        : [],
      signedIn: !!viewer,
    };
  }

  /**
   * Oricine are cont poate scrie, cu sau fără eveniment. O recenzie cere un eveniment care a început;
   * punctele pentru ea și semnul „bilet verificat” rămân doar ale celor cu bilet.
   */
  async create(user: UserRecord, slug: string | null, text: string, stars: number | null): Promise<string | FeedError> {
    const event = slug === null ? undefined : await findEvent(slug);
    if (!event && (slug !== null || stars !== null)) return 'no-event';
    if (event && stars !== null && event.startDate > today(this.now())) return 'not-started';
    if (!this.allowWrite(user.id)) return 'too-many';
    const verified = !!event && (await this.ticketsOf(user.id)).includes(event.slug);
    const id = newId();
    await this.store.createPost({
      id, slug, authorId: user.id, text, stars, verified, likes: [], createdAt: new Date(this.now()).toISOString(),
    });
    if (stars !== null && verified) await this.award(user.id, `review:${slug}`, 'review');
    return id;
  }

  async addPhoto(user: UserRecord, id: string, jpeg: Buffer): Promise<boolean> {
    if ((await this.store.post(id))?.authorId !== user.id) return false;
    return this.store.addPhoto(id, jpeg, randomBytes(4).toString('hex'));
  }

  photo(id: string, version: string) {
    return this.store.photo(id, version);
  }

  async delete(user: UserRecord, id: string): Promise<boolean> {
    if ((await this.store.post(id))?.authorId !== user.id) return false;
    await this.store.deletePost(id);
    return true;
  }

  async like(user: UserRecord, id: string) {
    await this.seed();
    const post = await this.store.post(id);
    const result = post && (await this.store.toggleLike(id, user.id));
    if (post && result?.liked) await this.notifyAuthor(post, user, 'like');
    return result;
  }

  async comment(user: UserRecord, id: string, text: string): Promise<true | 'no-post' | 'too-many'> {
    await this.seed();
    const post = await this.store.post(id);
    if (!post) return 'no-post';
    if (!this.allowWrite(user.id)) return 'too-many';
    await this.store.addComment({
      id: newId(), postId: id, authorId: user.id, text, createdAt: new Date(this.now()).toISOString(),
    });
    await this.notifyAuthor(post, user, 'comment');
    return true;
  }

  async notifications(user: UserRecord): Promise<NotificationData[]> {
    const notes = (await this.store.notifications(user.id)).slice(0, SHOWN);
    const authors = await this.authors(notes.map((note) => note.actorId).filter(Boolean));
    return notes.map((note) => ({
      id: note.id,
      kind: note.kind,
      actor: note.actorId ? authors(note.actorId).name : '',
      slug: note.slug ?? null,
      points: note.points ?? null,
      reason: note.reason ?? null,
      read: note.read,
      createdAt: note.createdAt,
    }));
  }

  async unread(user: UserRecord): Promise<number> {
    return (await this.store.notifications(user.id)).filter((note) => !note.read).length;
  }

  markRead(user: UserRecord) {
    return this.store.markRead(user.id);
  }

  async rewards(user: UserRecord): Promise<RewardsData> {
    await this.syncProfile(user);
    const record = await this.store.points(user.id);
    const points = Object.values(record.earned).reduce((a, b) => a + b, 0) - record.spent;
    return {
      points,
      steps: PROFILE_STEPS.map((kind) => ({ kind, points: EARN[kind], done: `profile:${kind}` in record.earned })),
      reviewPoints: EARN.review,
      rewards: REWARDS.map(({ cost, percent }) => ({ cost, percent, affordable: points >= cost })),
      codes: (await this.store.rewardCodes(user.id)).map(({ code, percent, usedBy, createdAt }) => ({
        code, percent, used: !!usedBy, createdAt,
      })),
    };
  }

  /** Acordă punctele pentru pașii de profil deja făcuți. Sigur de apelat oricând. */
  async syncProfile(user: UserRecord): Promise<void> {
    const { earned } = await this.store.points(user.id);
    for (const kind of PROFILE_STEPS) {
      if (STEP_DONE[kind](user) && !(`profile:${kind}` in earned)) await this.award(user.id, `profile:${kind}`, kind);
    }
  }

  async redeem(user: UserRecord, cost: number): Promise<string | undefined> {
    const reward = rewardFor(cost);
    if (!reward) return undefined;
    const code = REWARD_PREFIX + Array.from({ length: 8 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
    const saved = await this.store.redeem(
      { code, userId: user.id, percent: reward.percent, createdAt: new Date(this.now()).toISOString() },
      cost,
    );
    return saved ? code : undefined;
  }

  /** Pentru vânzări: codul e al cumpărătorului și nefolosit. */
  async rewardPromo(code: string, userId: string): Promise<Promo | undefined> {
    if (!code.startsWith(REWARD_PREFIX)) return undefined;
    const found = await this.store.rewardCode(code);
    return found && found.userId === userId && !found.usedBy ? { percent: found.percent, maxUses: 1 } : undefined;
  }

  useReward(code: string, orderId: string) {
    return this.store.useRewardCode(code, orderId);
  }

  removeUser(userId: string) {
    return this.store.removeUser(userId);
  }

  private allowWrite(userId: string): boolean {
    const since = this.now() - WRITE_LIMIT.minutes * 60_000;
    const recent = (this.writes.get(userId) ?? []).filter((time) => time > since);
    if (recent.length >= WRITE_LIMIT.count) return false;
    this.writes.set(userId, [...recent, this.now()]);
    return true;
  }

  private async award(userId: string, key: string, kind: EarnKind) {
    if (!(await this.store.award(userId, key, EARN[kind]))) return;
    await this.store.notify({
      id: newId(), userId, kind: 'points', actorId: '', points: EARN[kind], reason: kind, read: false,
      createdAt: new Date(this.now()).toISOString(),
      ...(kind === 'review' && { slug: key.slice('review:'.length) }),
    });
  }

  private async notifyAuthor(post: PostRecord, actor: UserRecord, kind: 'like' | 'comment') {
    if (post.authorId.startsWith(DEMO) || post.authorId === actor.id) return;
    await this.store.notify({
      id: newId(), userId: post.authorId, kind, actorId: actor.id, postId: post.id,
      ...(post.slug && { slug: post.slug }),
      read: false, createdAt: new Date(this.now()).toISOString(),
    });
  }

  /** Numele și poza fiecărui autor; conturile șterse apar fără nume. */
  private async authors(ids: string[]): Promise<(id: string) => FeedAuthor> {
    const real = [...new Set(ids.filter((id) => !id.startsWith(DEMO)))];
    const accounts = new Map((await this.users(real)).map((user) => [user.id, user]));
    const fans = new Map(listFans().map((fan) => [fan.id, fan.name]));
    return (id) => {
      if (id.startsWith(DEMO)) {
        const fan = id.slice(DEMO.length);
        return { name: fans.get(fan) ?? fan, photo: fanPhoto(fan), demo: true };
      }
      const user = accounts.get(id);
      return { name: user?.displayName ?? '—', photo: user ? userPhoto(user) : null, demo: false };
    };
  }

  /** Postările demo intră în bază la prima folosire, ca să poată primi aprecieri și comentarii. */
  private seed(): Promise<void> {
    return (this.seeded ??= (async () => {
      for (const post of DEMO_POSTS) await this.store.ensurePost(post);
      for (const comment of DEMO_COMMENTS) await this.store.ensureComment(comment);
    })().catch((error) => {
      this.seeded = undefined;
      throw error;
    }));
  }
}
