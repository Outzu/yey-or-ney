import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import type { ResolveFn, Routes } from '@angular/router';
import { catchError, of, throwError } from 'rxjs';
import type {
  AccountData,
  ArtistOption,
  EventCardData,
  EventDetailsData,
  GroupData,
  GroupSummary,
  InviteData,
  ProfileData,
} from '@/domain/api';
import { AccountPage } from './pages/account-page';
import { EventPage } from './pages/event-page';
import { EventsPage } from './pages/events-page';
import { ForYouPage } from './pages/for-you-page';
import { InterviewPage } from './pages/interview-page';
import { NotFound } from './pages/not-found';
import { PrivacyPage } from './pages/privacy-page';
import { ProfilePage } from './pages/profile-page';

/** null când resursa lipsește; restul erorilor rămân erori. */
const getOrNull = <T>(url: string) =>
  inject(HttpClient)
    .get<T>(url)
    .pipe(
      catchError((error: HttpErrorResponse) =>
        error.status === 404 ? of(null) : throwError(() => error),
      ),
    );

const forYou: ResolveFn<EventCardData[]> = () =>
  inject(HttpClient).get<EventCardData[]>('/api/for-you');

const allEvents: ResolveFn<EventCardData[]> = (route) =>
  inject(HttpClient).get<EventCardData[]>('/api/events', {
    params: { q: route.queryParams['q'] ?? '' },
  });

const artists: ResolveFn<ArtistOption[]> = () =>
  inject(HttpClient).get<ArtistOption[]>('/api/artists');

const account: ResolveFn<AccountData | null> = () =>
  inject(HttpClient).get<AccountData | null>('/api/account');

const eventDetails: ResolveFn<EventDetailsData | null> = (route) =>
  getOrNull<EventDetailsData>(`/api/events/${encodeURIComponent(route.params['slug'])}`);

const profile: ResolveFn<ProfileData | null> = (route) =>
  getOrNull<ProfileData>(`/api/profiles/${encodeURIComponent(route.params['handle'])}`);

const groupList: ResolveFn<{ groups: GroupSummary[] } | null> = () =>
  inject(HttpClient).get<{ groups: GroupSummary[] } | null>('/api/groups');

const demoGroup: ResolveFn<GroupData> = () => inject(HttpClient).get<GroupData>('/api/groups/demo');

const group: ResolveFn<GroupData | null> = (route) =>
  getOrNull<GroupData>(`/api/groups/${encodeURIComponent(route.params['id'])}`);

const invite: ResolveFn<InviteData | null> = (route) =>
  getOrNull<InviteData>(`/api/invites/${encodeURIComponent(route.params['code'])}`);

// Grupurile se încarcă la cerere, ca pachetul inițial să rămână sub buget.
const groupPage = () => import('./pages/group-page').then((m) => m.GroupPage);

export const routes: Routes = [
  { path: '', component: ForYouPage, resolve: { events: forYou }, runGuardsAndResolvers: 'always' },
  {
    path: 'evenimente',
    component: EventsPage,
    resolve: { events: allEvents },
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'evenimente/:slug',
    component: EventPage,
    resolve: { event: eventDetails },
    runGuardsAndResolvers: 'always',
  },
  { path: 'cont', component: AccountPage, resolve: { account }, runGuardsAndResolvers: 'always' },
  { path: 'gusturi', component: InterviewPage, resolve: { account, artists } },
  { path: 'grupuri', loadComponent: () => import('./pages/groups-page').then((m) => m.GroupsPage), resolve: { data: groupList }, runGuardsAndResolvers: 'always' },
  { path: 'grupuri/demo', loadComponent: groupPage, resolve: { group: demoGroup }, runGuardsAndResolvers: 'always' },
  { path: 'grupuri/intra/:code', loadComponent: () => import('./pages/invite-page').then((m) => m.InvitePage), resolve: { invite }, runGuardsAndResolvers: 'always' },
  { path: 'grupuri/:id', loadComponent: groupPage, resolve: { group }, runGuardsAndResolvers: 'always' },
  { path: 'confidentialitate', component: PrivacyPage },
  { path: 'u/:handle', component: ProfilePage, resolve: { profile } },
  { path: '**', component: NotFound },
];
