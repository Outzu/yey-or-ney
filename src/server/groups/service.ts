import { randomBytes, randomInt } from 'node:crypto';
import { INFLUENCER_GROUPS } from '@/data/influencer-groups';
import type { GroupData, GroupMember, GroupSummary, GroupView, InviteData, PublicGroupSummary } from '@/domain/api';
import { CODE_ALPHABET, CODE_LENGTH, averageTaste, groupChemistry } from '@/domain/group';
import type { FanProfile, Taste } from '@/domain/types';
import type { UserRecord } from '../accounts/types';
import { getArtists } from '../catalog';
import { getGroupEvents } from '../events';
import { listFans } from '../preferences';
import { fanPhoto, userPhoto } from '../photos';
import { influencerSummary, influencerView, publicView } from './public';
import type { GroupRecord, GroupStore } from './types';

export const MAX_MEMBERS = 20;
/** Grupurile publice primesc mai mulți oameni, dar fiecare afișare le citește gusturile. */
export const MAX_PUBLIC_MEMBERS = 200;
export const MAX_GROUPS = 20;
const LISTED_PUBLIC = 50;
const FACES = 4;
export const MAX_NAME = 40;

export type JoinResult = { id: string } | { error: 'not-found' | 'full' | 'too-many' };

const SHOWN_ARTISTS = 2;

/** artists se completează în toData, din taste; showArtists spune dacă avem voie. */
export type Scored = Omit<GroupMember, 'artists'> & { taste: Taste; showArtists: boolean };

export const groupPhoto = (group: GroupRecord) =>
  group.photo ? `/api/groups/${group.id}/photo?v=${group.photo}` : null;

const newCode = () =>
  Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');

/** Membrii așa cum au voie să fie văzuți: fără gusturi, cu doi artiști doar dacă îi arată. */
export async function toMembers(members: Scored[]): Promise<GroupMember[]> {
  const catalog = await getArtists();
  const favourites = (taste: Taste) =>
    Object.entries(taste)
      .sort((a, b) => b[1] - a[1])
      .slice(0, SHOWN_ARTISTS)
      .map(([id]) => catalog.get(id)?.name ?? id);
  return members.map(({ name, kind, photo, hasTaste, taste, showArtists }) => ({
    name, kind, photo, hasTaste, artists: showArtists ? favourites(taste) : [],
  }));
}

async function toData(
  group: Omit<GroupData, 'isPublic' | 'members' | 'events' | 'chemistry'>,
  members: Scored[],
): Promise<GroupData> {
  const you = members.find((member) => member.kind === 'you');
  const others = members.filter((member) => member !== you && member.hasTaste).map((member) => member.taste);
  return {
    ...group,
    isPublic: false,
    chemistry: you?.hasTaste && others.length > 0 ? groupChemistry(you.taste, averageTaste(others), await getArtists()) : null,
    members: await toMembers(members),
    events: await getGroupEvents(members.filter((member) => member.hasTaste)),
  };
}

const fanMember = ({ id, name, taste }: FanProfile, kind: 'you' | 'demo'): Scored => ({
  name, kind, photo: fanPhoto(id), hasTaste: true, taste, showArtists: true,
});

const toScored = (account: UserRecord, viewer?: UserRecord): Scored => {
  const isYou = account.id === viewer?.id;
  return {
    name: account.displayName,
    kind: isYou ? 'you' : 'friend',
    photo: isYou || account.isPublic ? userPhoto(account) : null,
    hasTaste: Object.keys(account.taste).length > 0,
    taste: account.taste,
    showArtists: isYou || (account.isPublic && account.showArtists),
  };
};

const influencerGroup = (id: string) => INFLUENCER_GROUPS.find((group) => group.id === id);

const demoMembers = () => listFans().map((fan) => fanMember(fan, 'demo'));

/** Grupul vizitatorilor: fanul demo ales, plus ceilalți fani demo. Nu se salvează. */
export function demoGroup(you: FanProfile): Promise<GroupData> {
  const others = listFans().filter((fan) => fan.id !== you.id);
  return toData(
    { id: null, name: '', photo: null, code: null, isOwner: false, demoFriends: true },
    [fanMember(you, 'you'), ...others.map((fan) => fanMember(fan, 'demo'))],
  );
}

export class Groups {
  constructor(
    private readonly store: GroupStore,
    private readonly users: (ids: string[]) => Promise<UserRecord[]>,
  ) {}

  /** undefined când utilizatorul are deja prea multe grupuri. */
  async create(owner: UserRecord, name: string, isPublic = false): Promise<string | undefined> {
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
      isPublic,
      createdAt: new Date().toISOString(),
    });
    return id;
  }

  async list(user: UserRecord): Promise<GroupSummary[]> {
    const records = (await this.store.forUser(user.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return Promise.all(
      records.map(async (group) => {
        const demo = influencerGroup(group.id);
        const shown = (await this.users(group.members.slice(0, FACES)))
          .filter((account) => !group.isPublic || account.isPublic || account.id === user.id)
          .map((account) => toScored(account, user));
        const fans = group.demoFriends || demo ? demoMembers() : [];
        return {
          id: group.id,
          name: group.name,
          photo: demo ? fanPhoto(demo.influencer.photo) : groupPhoto(group),
          members: group.members.length + (demo?.simulatedMembers ?? (group.demoFriends ? fans.length : 0)),
          isOwner: group.ownerId === user.id,
          isPublic: !!group.isPublic,
          faces: [...shown, ...fans].slice(0, FACES).map(({ name, photo }) => ({ name, photo })),
        };
      }),
    );
  }

  /** Grupurile pe care le poate găsi oricine, cele mai mari primele. */
  async listPublic(): Promise<PublicGroupSummary[]> {
    const records = await this.store.listPublic(LISTED_PUBLIC);
    const owners = new Map((await this.users([...new Set(records.map((g) => g.ownerId).filter(Boolean))])).map((u) => [u.id, u]));
    const joined = new Map(records.map((group) => [group.id, group.members.length]));
    return [
      ...(await Promise.all(INFLUENCER_GROUPS.map((group) => influencerSummary(group, joined.get(group.id) ?? 0)))),
      ...records
        .filter((group) => !influencerGroup(group.id))
        .map((group) => {
          const owner = owners.get(group.ownerId);
          return {
            id: group.id,
            name: group.name,
            photo: groupPhoto(group),
            owner: owner?.isPublic ? owner.displayName : null,
            description: null,
            demo: false,
            unofficial: false,
            artists: [],
            members: group.members.length,
            posts: 0,
          };
        }),
    ].sort((a, b) => b.members - a.members);
  }

  /** Grupul privat există doar pentru membri; pe cel public îl vede oricine. */
  async view(user: UserRecord | undefined, id: string, taste: Taste = user?.taste ?? {}): Promise<GroupView | undefined> {
    const group = await this.store.get(id);
    const demo = influencerGroup(id);
    if (demo) return influencerView(demo, taste, group?.members ?? [], user?.id);
    if (!group) return undefined;
    const isMember = !!user && group.members.includes(user.id);
    if (!isMember && !group.isPublic) return undefined;
    const accounts = await this.users(group.members);
    if (group.isPublic) return publicView(group, accounts, (account) => toScored(account, user), taste, user);
    const members = accounts.map((account) => toScored(account, user));
    if (group.demoFriends) members.push(...demoMembers());
    return toData(
      {
        id: group.id,
        name: group.name,
        photo: groupPhoto(group),
        code: group.code,
        isOwner: group.ownerId === user!.id,
        demoFriends: group.demoFriends,
      },
      members,
    );
  }

  async isMember(user: UserRecord, id: string): Promise<boolean> {
    return !!(await this.store.get(id))?.members.includes(user.id);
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
    return this.enter(user, await this.store.byCode(code));
  }

  /** Într-un grup public se intră fără cod. */
  async joinPublic(user: UserRecord, id: string): Promise<JoinResult> {
    const demo = influencerGroup(id);
    if (demo) {
      await this.store.ensure({
        id, code: '', name: demo.name, ownerId: '', members: [], demoFriends: false, isPublic: true,
        createdAt: new Date().toISOString(),
      });
    }
    const group = await this.store.get(id);
    return this.enter(user, group?.isPublic ? group : undefined);
  }

  private async enter(user: UserRecord, group: GroupRecord | undefined): Promise<JoinResult> {
    if (!group) return { error: 'not-found' };
    if (group.members.includes(user.id)) return { id: group.id };
    if ((await this.store.forUser(user.id)).length >= MAX_GROUPS) return { error: 'too-many' };
    return (await this.store.addMember(group.id, user.id, group.isPublic ? MAX_PUBLIC_MEMBERS : MAX_MEMBERS))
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

  /** Doar proprietarul hotărăște cine vede grupul. */
  async setPublic(user: UserRecord, id: string, on: boolean): Promise<boolean> {
    const group = await this.store.get(id);
    if (group?.ownerId !== user.id) return false;
    await this.store.setPublic(id, on);
    return true;
  }

  async photo(user: UserRecord | undefined, id: string): Promise<Buffer | undefined> {
    const group = await this.store.get(id);
    if (!group?.isPublic && !(user && group?.members.includes(user.id))) return undefined;
    return group?.photo ? this.store.photo(id) : undefined;
  }

  /** Doar proprietarul schimbă poza grupului. */
  async setPhoto(user: UserRecord, id: string, jpeg: Buffer): Promise<boolean> {
    const group = await this.store.get(id);
    if (group?.ownerId !== user.id) return false;
    await this.store.setPhoto(id, jpeg, randomBytes(4).toString('hex'));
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
