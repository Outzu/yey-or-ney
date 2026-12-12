import { firestore } from '../accounts/firebase';
import { withoutMember } from './memory';
import type { GroupRecord, GroupStore } from './types';

export class FirestoreGroupStore implements GroupStore {
  private readonly db = firestore();
  private readonly groups = this.db.collection('groups');

  async get(id: string) {
    return (await this.groups.doc(id).get()).data() as GroupRecord | undefined;
  }
  async byCode(code: string) {
    const found = await this.groups.where('code', '==', code).limit(1).get();
    return found.docs[0]?.data() as GroupRecord | undefined;
  }
  async forUser(userId: string) {
    const found = await this.groups.where('members', 'array-contains', userId).get();
    return found.docs.map((doc) => doc.data() as GroupRecord);
  }
  async create(group: GroupRecord) {
    await this.groups.doc(group.id).create(group);
  }
  async addMember(id: string, userId: string, limit: number) {
    const ref = this.groups.doc(id);
    return this.db.runTransaction(async (tx) => {
      const group = (await tx.get(ref)).data() as GroupRecord | undefined;
      if (!group) return false;
      if (group.members.includes(userId)) return true;
      if (group.members.length >= limit) return false;
      tx.update(ref, { members: [...group.members, userId] });
      return true;
    });
  }
  async removeMember(id: string, userId: string) {
    const ref = this.groups.doc(id);
    await this.db.runTransaction(async (tx) => {
      const group = (await tx.get(ref)).data() as GroupRecord | undefined;
      if (!group) return;
      const rest = withoutMember(group, userId);
      if (rest) tx.update(ref, { members: rest.members, ownerId: rest.ownerId });
      else tx.delete(ref);
    });
  }
  async setDemoFriends(id: string, on: boolean) {
    await this.groups.doc(id).update({ demoFriends: on });
  }
  async delete(id: string) {
    await this.groups.doc(id).delete();
  }
}
