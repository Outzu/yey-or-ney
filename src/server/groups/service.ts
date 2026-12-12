import { randomBytes, randomInt } from 'node:crypto';
import type { GroupData, GroupMember, GroupSummary, InviteData } from '@/domain/api';
import { CODE_ALPHABET, CODE_LENGTH } from '@/domain/group';
import type { FanProfile, Taste } from '@/domain/types';
import type { UserRecord } from '../accounts/types';
import { getGroupEvents } from '../events';
import { listFans } from '../preferences';
import type { GroupRecord, GroupStore } from './types';

export const MAX_MEMBERS = 20;
export const MAX_GROUPS = 20;
export const MAX_NAME = 40;

export type JoinResult = { id: string } | { error: 'not-found' | 'full' | 'too-many' };

type Scored = GroupMember & { taste: Taste };

const newCode = () =>
  Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');

async function toData(group: Omit<GroupData, 'members' | 'events'>, members: Scored[]): Promise<GroupData> {
  const scored = members.filter((member) => member.hasTaste);
  return {
    ...group,
    members: members.map(({ name, kind, hasTaste }) => ({ name, kind, hasTaste })),
    events: await getGroupEvents(scored),
  };
}

const demoMembers = (fans: readonly FanProfile[]): Scored[] =>
  fans.map(({ name, taste }) => ({ name, kind: 'demo', hasTaste: true, taste }));

/** Grupul vizitatorilor: fanul demo ales, plus ceilalți fani demo. Nu se salvează. */
export function demoGroup(you: FanProfile): Promise<GroupData> {
  const others = listFans().filter((fan) => fan.id !== you.id);
  return toData(
    { id: null, name: '', code: null, isOwner: false, demoFriends: true },
    [{ name: you.name, kind: 'you', hasTaste: true, taste: you.taste }, ...demoMembers(others)],
  );
}

export class Groups {
  constructor(
    private readonly store: GroupStore,
    private readonly users: (ids: string[]) => Promise<UserRecord[]>,
  ) {}

  /** undefined când utilizatorul are deja prea multe grupuri. */
  async create(owner: UserRecord, name: string): Promise<string | undefined> {
    if ((await this.store.forUser(owner.id)).length >= MAX_GROUPS) return undefined;
    let code = newCode();
    while (await this.store.byCode(code)) code = newCode();
    const id = randomBytes(12).toString('base64url');
    await this.store.create({
      id,
      code,
      name: name.trim().slice(0, MAX_NAME),
      ownerId: owner.id,
      members: [owner.id],
      demoFriends: false,
      createdAt: new Date().toISOString(),
    });
    return id;
  }

  async list(user: UserRecord): Promise<GroupSummary[]> {
    return (await this.store.forUser(user.id))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((group) => ({
        id: group.id,
        name: group.name,
        members: group.members.length + (group.demoFriends ? listFans().length : 0),
        isOwner: group.ownerId === user.id,
      }));
  }

  /** Doar membrii văd grupul; pentru ceilalți nu există. */
  async view(user: UserRecord, id: string): Promise<GroupData | undefined> {
    const group = await this.memberOf(user, id);
    if (!group) return undefined;
    const accounts = await this.users(group.members);
    const members: Scored[] = accounts.map((account) => ({
      name: account.displayName,
      kind: account.id === user.id ? 'you' : 'friend',
      hasTaste: Object.keys(account.taste).length > 0,
      taste: account.taste,
    }));
    if (group.demoFriends) members.push(...demoMembers(listFans()));
    return toData(
      {
        id: group.id,
        name: group.name,
        code: group.code,
        isOwner: group.ownerId === user.id,
        demoFriends: group.demoFriends,
      },
      members,
    );
  }

  /** Ce vede cine deschide linkul de invitație, înainte să intre. */
  async invite(code: string, user?: UserRecord): Promise<InviteData | undefined> {
    const group = await this.store.byCode(code);
    if (!group) return undefined;
    const [owner] = await this.users([group.ownerId]);
    return {
      code,
      name: group.name,
      owner: owner?.displayName ?? '',
      members: group.members.length,
      isMember: !!user && group.members.includes(user.id),
    };
  }

  async join(user: UserRecord, code: string): Promise<JoinResult> {
    const group = await this.store.byCode(code);
    if (!group) return { error: 'not-found' };
    if (group.members.includes(user.id)) return { id: group.id };
    if ((await this.store.forUser(user.id)).length >= MAX_GROUPS) return { error: 'too-many' };
    return (await this.store.addMember(group.id, user.id, MAX_MEMBERS))
      ? { id: group.id }
      : { error: 'full' };
  }

  async leave(user: UserRecord, id: string): Promise<boolean> {
    if (!(await this.memberOf(user, id))) return false;
    await this.store.removeMember(id, user.id);
    return true;
  }

  async setDemoFriends(user: UserRecord, id: string, on: boolean): Promise<boolean> {
    if (!(await this.memberOf(user, id))) return false;
    await this.store.setDemoFriends(id, on);
    return true;
  }

  async delete(user: UserRecord, id: string): Promise<boolean> {
    const group = await this.store.get(id);
    if (group?.ownerId !== user.id) return false;
    await this.store.delete(id);
    return true;
  }

  /** La ștergerea contului: iese din toate grupurile, iar rolul de proprietar trece mai departe. */
  async removeUser(userId: string): Promise<void> {
    for (const group of await this.store.forUser(userId)) {
      await this.store.removeMember(group.id, userId);
    }
  }

  private async memberOf(user: UserRecord, id: string): Promise<GroupRecord | undefined> {
    const group = await this.store.get(id);
    return group?.members.includes(user.id) ? group : undefined;
  }
}
