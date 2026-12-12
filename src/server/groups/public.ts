import type { InfluencerGroup } from '@/data/influencer-groups';
import type { PublicGroupData, PublicGroupSummary } from '@/domain/api';
import { averageTaste, groupChemistry } from '@/domain/group';
import { genreShares } from '@/domain/taste';
import type { Taste } from '@/domain/types';
import type { UserRecord } from '../accounts/types';
import { findEvent, getArtists } from '../catalog';
import { getForYou, getGroupEvents } from '../events';
import { artistPhoto, fanPhoto, userPhoto } from '../photos';
import { listFans } from '../preferences';
import { groupPhoto, toMembers, type Scored } from './service';
import type { GroupRecord } from './types';

const SHOWN = 6;

const fanName = (id: string) => listFans().find((fan) => fan.id === id)!.name;

/** Partea calculată din gusturi. `shared` conține doar gusturile pe care avem voie să le arătăm. */
async function tasteParts(viewer: Taste, tastes: Taste[], shared: Taste[], going: string[] = []) {
  const catalog = await getArtists();
  const group = averageTaste(shared);
  const scores = new Map(
    (await getGroupEvents(tastes.map((taste) => ({ name: '', taste })))).map((event) => [event.slug, event.score]),
  );
  const events = (await getForYou(viewer))
    .filter((event) => scores.has(event.slug))
    .map((event) => ({ ...event, groupScore: scores.get(event.slug)!, hostGoing: going.includes(event.slug) }))
    .sort((a, b) => Number(b.hostGoing) - Number(a.hostGoing) || b.groupScore - a.groupScore)
    .slice(0, SHOWN);
  return {
    events,
    chemistry: groupChemistry(viewer, averageTaste(tastes), catalog),
    genres: genreShares(group, catalog).slice(0, SHOWN),
    topArtists: Object.entries(group)
      .sort((a, b) => b[1] - a[1])
      .slice(0, SHOWN)
      .map(([id]) => ({ name: catalog.get(id)?.name ?? id, photo: artistPhoto(id) })),
  };
}

export async function influencerSummary(group: InfluencerGroup, joined: number): Promise<PublicGroupSummary> {
  const catalog = await getArtists();
  return {
    id: group.id,
    name: group.name,
    photo: fanPhoto(group.influencer.photo),
    owner: group.influencer.name,
    description: group.description,
    demo: true,
    unofficial: !!group.influencer.real,
    artists: Object.entries(group.taste)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([id]) => catalog.get(id)?.name ?? id),
    members: group.simulatedMembers + joined,
    posts: group.posts.length,
  };
}

export async function influencerView(
  group: InfluencerGroup,
  viewer: Taste,
  joined: string[] = [],
  userId?: string,
): Promise<PublicGroupData> {
  const { id, name, influencer, description } = group;
  const photo = fanPhoto(influencer.photo);
  return {
    isPublic: true,
    id, name, photo, description,
    code: null,
    demo: true,
    unofficial: !!influencer.real,
    isOwner: false,
    isMember: !!userId && joined.includes(userId),
    memberCount: group.simulatedMembers + joined.length,
    owner: { name: influencer.name, handle: influencer.handle, photo },
    members: [],
    ...(await tasteParts(viewer, [group.taste], [group.taste], group.going)),
    posts: await Promise.all(
      group.posts.map(async (post) => {
        const event = post.event && (await findEvent(post.event));
        return {
          name: fanName(post.fan),
          photo: fanPhoto(post.fan),
          date: post.date,
          event: event ? { slug: event.slug, title: event.title } : null,
          text: post.text,
          likes: post.likes,
          comments: (post.comments ?? []).map(({ fan, text }) => ({ name: fanName(fan), text })),
        };
      }),
    ),
  };
}

export async function publicView(
  group: GroupRecord,
  accounts: UserRecord[],
  toScored: (account: UserRecord) => Scored,
  viewer: Taste,
  user?: UserRecord,
): Promise<PublicGroupData> {
  const owner = accounts.find((account) => account.id === group.ownerId);
  const isMember = !!user && group.members.includes(user.id);
  const visible = accounts.filter((account) => account.isPublic || account.id === user?.id);
  const tastes = accounts.map((account) => account.taste).filter((taste) => Object.keys(taste).length > 0);
  const shared = accounts
    .filter((account) => account.isPublic && account.showArtists && Object.keys(account.taste).length > 0)
    .map((account) => account.taste);
  return {
    isPublic: true,
    id: group.id,
    name: group.name,
    photo: groupPhoto(group),
    code: isMember ? group.code : null,
    demo: false,
    unofficial: false,
    isOwner: !!user && group.ownerId === user.id,
    isMember,
    memberCount: group.members.length,
    owner: owner?.isPublic
      ? { name: owner.displayName, handle: owner.handle, photo: userPhoto(owner) }
      : null,
    description: null,
    members: await toMembers(visible.map(toScored)),
    ...(await tasteParts(viewer, tastes, shared)),
    posts: [],
  };
}
