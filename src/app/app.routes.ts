import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { RedirectCommand, type ResolveFn, Router, type Routes } from '@angular/router';
import { catchError, map, of, throwError } from 'rxjs';
import type {
  AccountData,
  EventCardData,
  EventDetailsData,
  GroupData,
  GroupSummary,
  InviteData,
  PhotoCreditData,
  ProfileData,
} from '@/domain/api';
import { EventsPage } from './pages/events-page';
import { ForYouPage } from './pages/for-you-page';
import { NotFound } from './pages/not-found';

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

/** Setările cer un cont; vizitatorii ajung la autentificare. */
const account: ResolveFn<AccountData> = () => {
  const router = inject(Router);
  return inject(HttpClient)
    .get<AccountData | null>('/api/account')
    .pipe(map((data) => data ?? new RedirectCommand(router.parseUrl('/cont'))));
};

const ownProfile: ResolveFn<ProfileData | null> = () =>
  inject(HttpClient).get<ProfileData | null>('/api/profile');

const photoCredits: ResolveFn<PhotoCreditData[]> = () =>
  inject(HttpClient).get<PhotoCreditData[]>('/api/photo-credits');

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

const groupPage = () => import('./pages/group-page').then((m) => m.GroupPage);

// Paginile deschise mai rar se descarcă la cerere.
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
    loadComponent: () => import('./pages/event-page').then((m) => m.EventPage),
    resolve: { event: eventDetails },
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'cont',
    loadComponent: () => import('./pages/account-page').then((m) => m.AccountPage),
    resolve: { profile: ownProfile },
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'setari',
    loadComponent: () => import('./pages/settings-page').then((m) => m.SettingsPage),
    resolve: { account },
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'credite-foto',
    loadComponent: () => import('./pages/photo-credits-page').then((m) => m.PhotoCreditsPage),
    resolve: { credits: photoCredits },
  },
  {
    path: 'grupuri',
    loadComponent: () => import('./pages/groups-page').then((m) => m.GroupsPage),
    resolve: { data: groupList },
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'grupuri/demo',
    loadComponent: groupPage,
    resolve: { group: demoGroup },
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'grupuri/intra/:code',
    loadComponent: () => import('./pages/invite-page').then((m) => m.InvitePage),
    resolve: { invite },
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'grupuri/:id',
    loadComponent: groupPage,
    resolve: { group },
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'confidentialitate',
    loadComponent: () => import('./pages/privacy-page').then((m) => m.PrivacyPage),
  },
  {
    path: 'u/:handle',
    loadComponent: () => import('./pages/profile-page').then((m) => m.ProfilePage),
    resolve: { profile },
    runGuardsAndResolvers: 'always',
  },
  { path: '**', component: NotFound },
];
