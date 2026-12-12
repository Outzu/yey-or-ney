import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import type { ResolveFn, Routes } from '@angular/router';
import { catchError, of, throwError } from 'rxjs';
import type {
  AccountData,
  ArtistOption,
  EventCardData,
  EventDetailsData,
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

/** null când resursa lipsește sau cere autentificare; restul erorilor rămân erori. */
const getOrNull = <T>(url: string) =>
  inject(HttpClient)
    .get<T>(url)
    .pipe(
      catchError((error: HttpErrorResponse) =>
        error.status === 404 || error.status === 401 ? of(null) : throwError(() => error),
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

const account: ResolveFn<AccountData | null> = () => getOrNull<AccountData>('/api/account');

const eventDetails: ResolveFn<EventDetailsData | null> = (route) =>
  getOrNull<EventDetailsData>(`/api/events/${encodeURIComponent(route.params['slug'])}`);

const profile: ResolveFn<ProfileData | null> = (route) =>
  getOrNull<ProfileData>(`/api/profiles/${encodeURIComponent(route.params['handle'])}`);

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
  { path: 'confidentialitate', component: PrivacyPage },
  { path: 'u/:handle', component: ProfilePage, resolve: { profile } },
  { path: '**', component: NotFound },
];
