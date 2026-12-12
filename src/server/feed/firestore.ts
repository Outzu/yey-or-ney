import { FieldPath, FieldValue } from 'firebase-admin/firestore';
import { MAX_PHOTOS } from '@/domain/feed';
import { firestore } from '../accounts/firebase';
import { grant } from './points';
import type {
  CommentRecord, DailyLimit, FeedStore, NotificationRecord, PointsRecord, PostRecord, RewardCode,
} from './types';

/** Cât citim odată; prototipul nu are nevoie de paginare. */
const LIMIT = 200;
const newest = <T extends { createdAt: string }>(a: T, b: T) => b.createdAt.localeCompare(a.createdAt);

/**
 * Interogările folosesc un singur câmp și sortează în memorie, deci nu cer indexuri compuse.
 */
export class FirestoreFeedStore implements FeedStore {
  private readonly db = firestore();
  private readonly postCol = this.db.collection('feedPosts');
  private readonly photoCol = this.db.collection('feedPhotos');
  private readonly commentCol = this.db.collection('feedComments');
  private readonly noteCol = this.db.collection('notifications');
  private readonly pointCol = this.db.collection('points');
  private readonly codeCol = this.db.collection('rewardCodes');

  async posts(slug?: string) {
    const query = slug
      ? this.postCol.where('slug', '==', slug).limit(LIMIT)
      : this.postCol.orderBy('createdAt', 'desc').limit(LIMIT);
    return (await query.get()).docs.map((doc) => doc.data() as PostRecord).sort(newest);
  }
  async groupPosts(groupId: string) {
    const found = await this.postCol.where('groupId', '==', groupId).limit(LIMIT).get();
    return found.docs.map((doc) => doc.data() as PostRecord).sort(newest);
  }
  async post(id: string) {
    return (await this.postCol.doc(id).get()).data() as PostRecord | undefined;
  }
  async ensurePost(post: PostRecord) {
    const ref = this.postCol.doc(post.id);
    await this.db.runTransaction(async (tx) => {
      if (!(await tx.get(ref)).exists) tx.create(ref, post);
    });
  }
  async createPost(post: PostRecord) {
    await this.postCol.doc(post.id).create(post);
  }
  async addPhoto(id: string, jpeg: Buffer, version: string) {
    const ref = this.postCol.doc(id);
    return this.db.runTransaction(async (tx) => {
      const post = (await tx.get(ref)).data() as PostRecord | undefined;
      if (!post || (post.photos?.length ?? 0) >= MAX_PHOTOS) return false;
      tx.update(ref, { photos: [...(post.photos ?? []), version] });
      tx.create(this.photoCol.doc(`${id}-${version}`), { jpeg });
      return true;
    });
  }
  async photo(id: string, version: string) {
    const [current, old] = await this.db.getAll(this.photoCol.doc(`${id}-${version}`), this.photoCol.doc(id));
    return (current!.data() ?? old!.data())?.['jpeg'] as Buffer | undefined;
  }
  async deletePost(id: string) {
    const post = await this.post(id);
    const comments = await this.commentCol.where('postId', '==', id).get();
    const batch = this.db.batch().delete(this.postCol.doc(id)).delete(this.photoCol.doc(id));
    for (const version of post?.photos ?? []) batch.delete(this.photoCol.doc(`${id}-${version}`));
    for (const doc of comments.docs) batch.delete(doc.ref);
    await batch.commit();
  }
  async toggleLike(id: string, userId: string) {
    const ref = this.postCol.doc(id);
    return this.db.runTransaction(async (tx) => {
      const post = (await tx.get(ref)).data() as PostRecord | undefined;
      if (!post) return undefined;
      const liked = !post.likes.includes(userId);
      tx.update(ref, { likes: liked ? FieldValue.arrayUnion(userId) : FieldValue.arrayRemove(userId) });
      return { liked, likes: post.likes.length + (liked ? 1 : -1) };
    });
  }

  async comments(postIds: string[]) {
    const found: CommentRecord[] = [];
    // „in” acceptă cel mult 30 de valori.
    for (let i = 0; i < postIds.length; i += 30) {
      const chunk = await this.commentCol.where('postId', 'in', postIds.slice(i, i + 30)).get();
      found.push(...chunk.docs.map((doc) => doc.data() as CommentRecord));
    }
    return found;
  }
  async ensureComment(comment: CommentRecord) {
    const ref = this.commentCol.doc(comment.id);
    await this.db.runTransaction(async (tx) => {
      if (!(await tx.get(ref)).exists) tx.create(ref, comment);
    });
  }
  async addComment(comment: CommentRecord) {
    await this.commentCol.doc(comment.id).create(comment);
  }

  async notifications(userId: string) {
    const found = await this.noteCol.where('userId', '==', userId).limit(LIMIT).get();
    return found.docs.map((doc) => doc.data() as NotificationRecord).sort(newest);
  }
  async notify(notification: NotificationRecord) {
    await this.noteCol.doc(notification.id).set(notification);
  }
  async markRead(userId: string) {
    const unread = await this.noteCol.where('userId', '==', userId).where('read', '==', false).get();
    const batch = this.db.batch();
    for (const doc of unread.docs) batch.update(doc.ref, { read: true });
    await batch.commit();
  }

  async points(userId: string) {
    return ((await this.pointCol.doc(userId).get()).data() as PointsRecord | undefined) ?? {
      userId, earned: {}, spent: 0,
    };
  }
  async award(userId: string, key: string, points: number, limit?: DailyLimit) {
    const ref = this.pointCol.doc(userId);
    // Cheia și plafonul se verifică în aceeași tranzacție, deci două cereri simultane nu plătesc de două ori.
    return this.db.runTransaction(async (tx) => {
      const record = (await tx.get(ref)).data() as PointsRecord | undefined;
      const granted = grant(record ?? { userId, earned: {}, spent: 0 }, key, points, limit);
      if (!granted) return 0;
      const earned = new FieldPath('earned', key);
      if (!record) {
        tx.create(ref, {
          userId, earned: { [key]: granted.points }, spent: 0, ...(granted.daily && { daily: granted.daily }),
        } satisfies PointsRecord);
      } else if (granted.daily) tx.update(ref, earned, granted.points, 'daily', granted.daily);
      else tx.update(ref, earned, granted.points);
      return granted.points;
    });
  }
  async redeem(code: RewardCode, cost: number) {
    const ref = this.pointCol.doc(code.userId);
    const codeRef = this.codeCol.doc(code.code);
    return this.db.runTransaction(async (tx) => {
      const [saved, existing] = await tx.getAll(ref, codeRef);
      const record = saved!.data() as PointsRecord | undefined;
      const balance = record ? Object.values(record.earned).reduce((a, b) => a + b, 0) - record.spent : 0;
      if (!record || balance < cost || existing!.exists) return false;
      tx.update(ref, { spent: record.spent + cost });
      tx.create(codeRef, code);
      return true;
    });
  }
  async rewardCode(code: string) {
    return (await this.codeCol.doc(code).get()).data() as RewardCode | undefined;
  }
  async rewardCodes(userId: string) {
    const found = await this.codeCol.where('userId', '==', userId).get();
    return found.docs.map((doc) => doc.data() as RewardCode).sort(newest);
  }
  async useRewardCode(code: string, orderId: string) {
    const ref = this.codeCol.doc(code);
    await this.db.runTransaction(async (tx) => {
      const found = (await tx.get(ref)).data() as RewardCode | undefined;
      if (found && !found.usedBy) tx.update(ref, { usedBy: orderId });
    });
  }

  async removeUser(userId: string) {
    for (const doc of (await this.postCol.where('authorId', '==', userId).get()).docs) {
      await this.deletePost(doc.id);
    }
    const batch = this.db.batch();
    for (const doc of (await this.postCol.where('likes', 'array-contains', userId).get()).docs) {
      batch.update(doc.ref, { likes: FieldValue.arrayRemove(userId) });
    }
    for (const doc of (await this.commentCol.where('authorId', '==', userId).get()).docs) batch.delete(doc.ref);
    for (const doc of (await this.noteCol.where('userId', '==', userId).get()).docs) batch.delete(doc.ref);
    for (const doc of (await this.codeCol.where('userId', '==', userId).get()).docs) batch.delete(doc.ref);
    batch.delete(this.pointCol.doc(userId));
    await batch.commit();
  }
}
