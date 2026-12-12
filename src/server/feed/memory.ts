import { MAX_PHOTOS } from '@/domain/feed';
import { grant } from './points';
import type {
  CommentRecord, DailyLimit, FeedStore, NotificationRecord, PointsRecord, PostRecord, RewardCode,
} from './types';

const copy = <T>(value: T): T => structuredClone(value);
const newest = <T extends { createdAt: string }>(a: T, b: T) => b.createdAt.localeCompare(a.createdAt);

export class MemoryFeedStore implements FeedStore {
  private readonly postMap = new Map<string, PostRecord>();
  private readonly photos = new Map<string, Buffer>();
  private readonly commentList: CommentRecord[] = [];
  private readonly notes: NotificationRecord[] = [];
  private readonly pointMap = new Map<string, PointsRecord>();
  private readonly codes = new Map<string, RewardCode>();

  async posts(slug?: string) {
    return [...this.postMap.values()].filter((p) => !slug || p.slug === slug).sort(newest).map(copy);
  }
  async groupPosts(groupId: string) {
    return [...this.postMap.values()].filter((p) => p.groupId === groupId).sort(newest).map(copy);
  }
  async post(id: string) {
    const post = this.postMap.get(id);
    return post && copy(post);
  }
  async ensurePost(post: PostRecord) {
    if (!this.postMap.has(post.id)) this.postMap.set(post.id, copy(post));
  }
  async createPost(post: PostRecord) {
    this.postMap.set(post.id, copy(post));
  }
  async addPhoto(id: string, jpeg: Buffer, version: string) {
    const post = this.postMap.get(id);
    if (!post || (post.photos?.length ?? 0) >= MAX_PHOTOS) return false;
    this.photos.set(`${id}-${version}`, jpeg);
    post.photos = [...(post.photos ?? []), version];
    return true;
  }
  async photo(id: string, version: string) {
    return this.photos.get(`${id}-${version}`);
  }
  async deletePost(id: string) {
    for (const version of this.postMap.get(id)?.photos ?? []) this.photos.delete(`${id}-${version}`);
    this.postMap.delete(id);
    for (let i = this.commentList.length - 1; i >= 0; i--) {
      if (this.commentList[i]!.postId === id) this.commentList.splice(i, 1);
    }
  }
  async toggleLike(id: string, userId: string) {
    const post = this.postMap.get(id);
    if (!post) return undefined;
    const liked = !post.likes.includes(userId);
    post.likes = liked ? [...post.likes, userId] : post.likes.filter((other) => other !== userId);
    return { liked, likes: post.likes.length };
  }

  async comments(postIds: string[]) {
    return this.commentList.filter((c) => postIds.includes(c.postId)).map(copy);
  }
  async ensureComment(comment: CommentRecord) {
    if (!this.commentList.some((c) => c.id === comment.id)) this.commentList.push(copy(comment));
  }
  async addComment(comment: CommentRecord) {
    this.commentList.push(copy(comment));
  }

  async notifications(userId: string) {
    return this.notes.filter((n) => n.userId === userId).sort(newest).map(copy);
  }
  async notify(notification: NotificationRecord) {
    this.notes.push(copy(notification));
  }
  async markRead(userId: string) {
    for (const note of this.notes) if (note.userId === userId) note.read = true;
  }

  async points(userId: string) {
    return copy(this.pointMap.get(userId) ?? { userId, earned: {}, spent: 0 });
  }
  async award(userId: string, key: string, points: number, limit?: DailyLimit) {
    const record = this.pointMap.get(userId) ?? { userId, earned: {}, spent: 0 };
    const granted = grant(record, key, points, limit);
    if (!granted) return 0;
    record.earned[key] = granted.points;
    if (granted.daily) record.daily = granted.daily;
    this.pointMap.set(userId, record);
    return granted.points;
  }
  async redeem(code: RewardCode, cost: number) {
    const record = this.pointMap.get(code.userId);
    const balance = record ? Object.values(record.earned).reduce((a, b) => a + b, 0) - record.spent : 0;
    if (!record || balance < cost || this.codes.has(code.code)) return false;
    record.spent += cost;
    this.codes.set(code.code, copy(code));
    return true;
  }
  async rewardCode(code: string) {
    const found = this.codes.get(code);
    return found && copy(found);
  }
  async rewardCodes(userId: string) {
    return [...this.codes.values()].filter((c) => c.userId === userId).sort(newest).map(copy);
  }
  async useRewardCode(code: string, orderId: string) {
    const found = this.codes.get(code);
    if (found && !found.usedBy) found.usedBy = orderId;
  }

  async removeUser(userId: string) {
    for (const post of [...this.postMap.values()]) {
      if (post.authorId === userId) await this.deletePost(post.id);
      else post.likes = post.likes.filter((id) => id !== userId);
    }
    for (let i = this.commentList.length - 1; i >= 0; i--) {
      if (this.commentList[i]!.authorId === userId) this.commentList.splice(i, 1);
    }
    for (let i = this.notes.length - 1; i >= 0; i--) {
      if (this.notes[i]!.userId === userId) this.notes.splice(i, 1);
    }
    this.pointMap.delete(userId);
    for (const [key, code] of this.codes) if (code.userId === userId) this.codes.delete(key);
  }
}
