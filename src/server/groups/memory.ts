import type { GroupRecord, GroupStore } from './types';

/** Scoate membrul și predă rolul de proprietar; undefined înseamnă că grupul rămâne gol. */
export function withoutMember(group: GroupRecord, userId: string): GroupRecord | undefined {
  const members = group.members.filter((id) => id !== userId);
  if (members.length === 0) return undefined;
  return { ...group, members, ownerId: members.includes(group.ownerId) ? group.ownerId : members[0]! };
}

export class MemoryGroupStore implements GroupStore {
  private readonly groups = new Map<string, GroupRecord>();
  private readonly photos = new Map<string, Buffer>();

  async get(id: string) {
    const group = this.groups.get(id);
    return group && structuredClone(group);
  }
  async byCode(code: string) {
    return [...this.groups.values()].map((g) => structuredClone(g)).find((g) => g.code === code);
  }
  async forUser(userId: string) {
    return [...this.groups.values()]
      .filter((g) => g.members.includes(userId))
      .map((g) => structuredClone(g));
  }
  async create(group: GroupRecord) {
    this.groups.set(group.id, structuredClone(group));
  }
  async addMember(id: string, userId: string, limit: number) {
    const group = this.groups.get(id);
    if (!group) return false;
    if (group.members.includes(userId)) return true;
    if (group.members.length >= limit) return false;
    group.members.push(userId);
    return true;
  }
  async removeMember(id: string, userId: string) {
    const group = this.groups.get(id);
    if (!group) return;
    const rest = withoutMember(group, userId);
    if (rest) this.groups.set(id, rest);
    else await this.delete(id);
  }
  async listPublic(limit: number) {
    return [...this.groups.values()].filter((g) => g.isPublic).slice(0, limit).map((g) => structuredClone(g));
  }
  async ensure(group: GroupRecord) {
    if (!this.groups.has(group.id)) await this.create(group);
  }
  async setPublic(id: string, on: boolean) {
    const group = this.groups.get(id);
    if (group) group.isPublic = on;
  }
  async setDemoFriends(id: string, on: boolean) {
    const group = this.groups.get(id);
    if (group) group.demoFriends = on;
  }
  async photo(id: string) {
    return this.photos.get(id);
  }
  async setPhoto(id: string, jpeg: Buffer, version: string) {
    const group = this.groups.get(id);
    if (!group) return;
    this.photos.set(id, jpeg);
    group.photo = version;
  }
  async delete(id: string) {
    this.photos.delete(id);
    this.groups.delete(id);
  }
}
