import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { type CanActivateFn, RedirectCommand, type ResolveFn, Router, type Routes } from '@angular/router';
import { catchError, map, of, throwError } from 'rxjs';
import type { LiveData } from '@/domain/live';
import type {
  AccountData,
  ArtistOption,
  EventCardData,
  EventDetailsData,
  EventSearchData,
  FeedData,
  NotificationData,
  OrderData,
  RewardsData,
  GroupData,
  GroupView,
  GroupsData,
  InviteData,
  PhotoCreditsData,
  ProfileData,
  SaleData,
  SalesReport,
} from '@/domain/api';
import { Session } from './core/session';
import type { AudienceData, DraftData, FinishedData, OrganizerData, ProgramData } from '@/domain/organizer';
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

/** „Pentru tine” are sens doar cu un cont; vizitatorii încep de la toate evenimentele. */
const memberHome: CanActivateFn = () =>
  !!inject(Session).current().user || inject(Router).parseUrl('/evenimente');

const forYou: ResolveFn<EventCardData[]> = () =>
  inject(HttpClient).get<EventCardData[]>('/api/for-you');

/** Filtrele din URL au aceleași nume ca parametrii API-ului. */
const allEvents: ResolveFn<EventSearchData> = (route) =>
  inject(HttpClient).get<EventSearchData>('/api/events', { params: route.queryParams });

/** Setările cer un cont; vizitatorii ajung la autentificare. */
const account: ResolveFn<AccountData> = () => {
  const router = inject(Router);
  return inject(HttpClient)
    .get<AccountData | null>('/api/account')
    .pipe(map((data) => data ?? new RedirectCommand(router.parseUrl('/cont'))));
};

const ownProfile: ResolveFn<ProfileData | null> = () =>
  inject(HttpClient).get<ProfileData | null>('/api/profile');

const photoCredits: ResolveFn<PhotoCreditsData> = () =>
  inject(HttpClient).get<PhotoCreditsData>('/api/photo-credits');

const eventDetails: ResolveFn<EventDetailsData | null> = (route) =>
  getOrNull<EventDetailsData>(`/api/events/${encodeURIComponent(route.params['slug'])}`);

/** Un eveniment încheiat nu are hartă live: duce înapoi la pagina lui. */
const liveMap: ResolveFn<LiveData> = (route) => {
  const router = inject(Router);
  const slug = encodeURIComponent(route.params['slug']);
  return inject(HttpClient).get<LiveData>(`/api/events/${slug}/live`).pipe(
    catchError((error: HttpErrorResponse) =>
      error.status === 404 ? of(new RedirectCommand(router.parseUrl(`/evenimente/${slug}`))) : throwError(() => error)),
  );
};

const profile: ResolveFn<ProfileData | null> = (route) =>
  getOrNull<ProfileData>(`/api/profiles/${encodeURIComponent(route.params['handle'])}`);

const sale: ResolveFn<SaleData | null> = (route) =>
  getOrNull<SaleData>(`/api/sales/${encodeURIComponent(route.params['slug'])}`);

const order: ResolveFn<OrderData | null> = (route) =>
  getOrNull<OrderData>(`/api/orders/${encodeURIComponent(route.params['id'])}`);

const tickets: ResolveFn<OrderData[] | null> = () =>
  inject(HttpClient).get<OrderData[] | null>('/api/tickets');

const salesReports: ResolveFn<SalesReport[] | null> = () =>
  inject(HttpClient).get<SalesReport[] | null>('/api/organizer/sales');

const groupList: ResolveFn<GroupsData> = () => inject(HttpClient).get<GroupsData>('/api/groups');

const demoGroup: ResolveFn<GroupData> = () => inject(HttpClient).get<GroupData>('/api/groups/demo');

const group: ResolveFn<GroupView | null> = (route) =>
  getOrNull<GroupView>(`/api/groups/${encodeURIComponent(route.params['id'])}`);

const invite: ResolveFn<InviteData | null> = (route) =>
  getOrNull<InviteData>(`/api/invites/${encodeURIComponent(route.params['code'])}`);

const groupPage = () => import('./pages/group-page').then((m) => m.GroupPage);

const feed: ResolveFn<FeedData> = (route) => {
  const slug = route.queryParams['eveniment'];
  return inject(HttpClient).get<FeedData>('/api/feed', { params: slug ? { eveniment: slug } : {} });
};

/** Notificările și punctele cer un cont; vizitatorii ajung la autentificare. */
const signedIn = <T>(url: string): ResolveFn<T> => () => {
  const router = inject(Router);
  return inject(HttpClient)
    .get<T | null>(url)
    .pipe(map((data) => data ?? new RedirectCommand(router.parseUrl('/cont'))));
};

/** Uneltele cer un cont de organizator; un eveniment sau o ciornă a altcuiva duce înapoi la panou. */
const owned = <T>(kind: string): ResolveFn<T> => (route) => {
  const router = inject(Router);
  return inject(HttpClient)
    .get<T | null>(`/api/organizer/${kind}/${encodeURIComponent(route.params['id'])}`)
    .pipe(
      map((data) => data ?? new RedirectCommand(router.parseUrl('/cont'))),
      catchError((error: HttpErrorResponse) =>
        error.status === 404 ? of(new RedirectCommand(router.parseUrl('/organizator'))) : throwError(() => error),
      ),
    );
};

const draft: ResolveFn<DraftData | null> = (route) => {
  const id = route.queryParams['ciorna'];
  return id ? getOrNull<DraftData>(`/api/organizer/drafts/${encodeURIComponent(id)}`) : of(null);
};

const artists: ResolveFn<ArtistOption[]> = () => inject(HttpClient).get<ArtistOption[]>('/api/artists');

// Paginile deschise mai rar se descarcă la cerere.
export const routes: Routes = [
  {
    path: '',
    canActivate: [memberHome],
    loadComponent: () => import('./pages/for-you-page').then((m) => m.ForYouPage),
    resolve: { events: forYou },
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'evenimente',
    loadComponent: () => import('./pages/events-page').then((m) => m.EventsPage),
    resolve: { found: allEvents },
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'evenimente/:slug',
    loadComponent: () => import('./pages/event-page').then((m) => m.EventPage),
    resolve: { event: eventDetails },
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'evenimente/:slug/live',
    loadComponent: () => import('./pages/live-page').then((m) => m.LivePage),
    resolve: { data: liveMap },
  },
  {
    path: 'evenimente/:slug/bilete',
    loadComponent: () => import('./pages/shop-page').then((m) => m.ShopPage),
    resolve: { sale },
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'comanda/:id',
    loadComponent: () => import('./pages/order-page').then((m) => m.OrderPage),
    resolve: { order },
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'comanda/:id/plata',
    loadComponent: () => import('./pages/demo-payment-page').then((m) => m.DemoPaymentPage),
    resolve: { order },
  },
  {
    path: 'bilete',
    loadComponent: () => import('./pages/my-tickets-page').then((m) => m.MyTicketsPage),
    resolve: { orders: tickets },
  },
  {
    path: 'organizator',
    loadComponent: () => import('./pages/organizer-page').then((m) => m.OrganizerPage),
    resolve: { organizer: signedIn<OrganizerData>('/api/organizer') },
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'organizator/constructor',
    loadComponent: () => import('./pages/organizer-builder-page').then((m) => m.OrganizerBuilderPage),
    resolve: { organizer: signedIn<OrganizerData>('/api/organizer'), draft, artists },
    // Adresa primește ciorna după prima salvare; planul din pagină rămâne cel de pe ecran.
    runGuardsAndResolvers: 'paramsChange',
  },
  {
    path: 'organizator/program/:id',
    loadComponent: () => import('./pages/organizer-program-page').then((m) => m.OrganizerProgramPage),
    resolve: { program: owned<ProgramData>('programs') },
  },
  {
    path: 'organizator/public/:id',
    loadComponent: () => import('./pages/organizer-audience-page').then((m) => m.OrganizerAudiencePage),
    resolve: { audience: owned<AudienceData>('audience') },
  },
  {
    path: 'organizator/raport/:id',
    loadComponent: () => import('./pages/organizer-report-page').then((m) => m.OrganizerReportPage),
    resolve: { event: owned<FinishedData>('finished') },
  },
  {
    path: 'organizator/vanzari',
    loadComponent: () => import('./pages/sales-page').then((m) => m.SalesPage),
    resolve: { reports: salesReports, organizer: signedIn<OrganizerData>('/api/organizer') },
  },
  {
    path: 'organizator/unelte',
    loadComponent: () => import('./pages/organizer-tools-page').then((m) => m.OrganizerToolsPage),
    resolve: { organizer: signedIn<OrganizerData>('/api/organizer') },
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
    path: 'feed',
    loadComponent: () => import('./pages/feed-page').then((m) => m.FeedPage),
    resolve: { feed },
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'notificari',
    loadComponent: () => import('./pages/notifications-page').then((m) => m.NotificationsPage),
    resolve: { notifications: signedIn<NotificationData[]>('/api/notifications') },
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'puncte',
    loadComponent: () => import('./pages/rewards-page').then((m) => m.RewardsPage),
    resolve: { rewards: signedIn<RewardsData>('/api/rewards') },
    runGuardsAndResolvers: 'always',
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
