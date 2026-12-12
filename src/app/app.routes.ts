import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import type { ResolveFn, Routes } from '@angular/router';
import { catchError, of, throwError } from 'rxjs';
import type { EventCardData, EventDetailsData } from '@/domain/api';
import { EventPage } from './pages/event-page';
import { ForYouPage } from './pages/for-you-page';
import { NotFound } from './pages/not-found';

const forYou: ResolveFn<EventCardData[]> = () =>
  inject(HttpClient).get<EventCardData[]>('/api/for-you');

const eventDetails: ResolveFn<EventDetailsData | null> = (route) =>
  inject(HttpClient)
    .get<EventDetailsData>(`/api/events/${encodeURIComponent(route.params['slug'])}`)
    .pipe(
      catchError((error: HttpErrorResponse) =>
        error.status === 404 ? of(null) : throwError(() => error),
      ),
    );

export const routes: Routes = [
  { path: '', component: ForYouPage, resolve: { events: forYou }, runGuardsAndResolvers: 'always' },
  {
    path: 'evenimente/:slug',
    component: EventPage,
    resolve: { event: eventDetails },
    runGuardsAndResolvers: 'always',
  },
  { path: '**', component: NotFound },
];
