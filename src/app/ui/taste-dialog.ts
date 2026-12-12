import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import {
  LucideArrowLeft, LucideArrowRight, LucideCheck, LucideDisc3, LucideDrama, LucideMicVocal, LucideTent, LucideX,
} from '@lucide/angular';
import { firstValueFrom, forkJoin } from 'rxjs';
import type { AccountData, ArtistOption, RewardsData } from '@/domain/api';
import { BUDGETS, MAX_FAVOURITES, MIN_ARTISTS, NIGHTS, TRAVEL, type Night, type Travel } from '@/domain/taste';
import { fold } from '@/domain/text';
import { CITIES, GENRES, type Genre } from '@/domain/types';
import { Coins } from '../core/coins';
import { I18n } from '../core/i18n';
import { quizTexts } from '../core/quiz-texts';
import { Session } from '../core/session';
import { ArtistFace } from './artist-face';
import { MusicConnect } from './music-connect';

const ARTISTS_STEP = 1;
const FAVOURITES_STEP = 2;
const LAST_STEP = 4;
/** Pentru ce se primesc puncte la fiecare pas; numele sunt cele din pagina de puncte. */
const STEP_KINDS = [['genres'], ['taste'], ['favourites'], ['nights'], ['plans', 'city']] as const;
const STAGE: readonly Genre[] = ['standup', 'theatre'];

/**
 * Chestionarul de gusturi. Se deschide peste orice pagină când URL-ul conține
 * ?gusturi, deci butonul Înapoi îl închide, iar serverul îl poate deschide după login.
 * Fiecare pas se salvează când treci mai departe, iar serverul spune câte puncte a adus.
 */
@Component({
  selector: 'app-taste-dialog',
  imports: [
    ArtistFace, LucideArrowLeft, LucideArrowRight, LucideCheck, LucideDisc3, LucideDrama, LucideMicVocal, LucideTent,
    LucideX, MusicConnect, NgTemplateOutlet,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './taste-dialog.css',
  templateUrl: './taste-dialog.html',
})
export class TasteDialog {
  protected readonly i18n = inject(I18n);
  protected readonly q = quizTexts();
  private readonly session = inject(Session);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly coins = inject(Coins);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly body = viewChild<ElementRef<HTMLElement>>('body');
  private readonly purse = viewChild<ElementRef<HTMLElement>>('purse');

  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  /** Pasul de start cerut de URL sau undefined când modala trebuie să stea închisă. */
  private readonly wanted = computed(() => {
    const value = this.params()?.get('gusturi');
    if (!value || !this.session.current().user) return undefined;
    return value === 'artisti' ? ARTISTS_STEP : 0;
  });

  protected readonly steps = LAST_STEP + 1;
  protected readonly groups = [
    { key: 'music', genres: GENRES.filter((genre) => genre !== 'sport' && !STAGE.includes(genre)) },
    { key: 'stage', genres: STAGE },
    { key: 'sport', genres: ['sport'] },
  ] as const satisfies readonly { key: string; genres: readonly Genre[] }[];
  protected readonly nightKinds = NIGHTS;
  protected readonly cities = CITIES;
  protected readonly travels = TRAVEL;
  protected readonly budgets = BUDGETS;
  protected readonly min = MIN_ARTISTS;
  protected readonly max = MAX_FAVOURITES;

  protected readonly account = signal<AccountData | undefined>(undefined);
  private readonly artists = signal<ArtistOption[]>([]);
  private readonly rewards = signal<RewardsData | null>(null);
  /** Numărul din pușculiță; urcă punct cu punct până la soldul de pe server. */
  protected readonly shown = signal(0);
  protected readonly step = signal(0);
  protected readonly backwards = signal(false);
  protected readonly query = signal('');
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected readonly chosenGenres = signal<ReadonlySet<Genre>>(new Set());
  protected readonly picked = signal<ReadonlySet<string>>(new Set());
  protected readonly favourites = signal<ReadonlySet<string>>(new Set());
  protected readonly nights = signal<ReadonlySet<Night>>(new Set());
  protected readonly city = signal('');
  protected readonly travel = signal<Travel | undefined>(undefined);
  protected readonly budget = signal<number | undefined>(undefined);
  /** S-a salvat ceva, deci scorurile din pagină trebuie recitite la închidere. */
  private saved = false;
  private ticking?: ReturnType<typeof setInterval>;

  protected readonly pickedArtists = computed(() =>
    this.artists().filter((artist) => this.picked().has(artist.id)),
  );
  /** Căutarea ignoră genurile; artiștii deja aleși rămân la vedere. */
  protected readonly visible = computed(() => {
    const query = fold(this.query().trim());
    const genres = this.chosenGenres();
    return this.artists().filter((artist) =>
      query
        ? fold(artist.name).includes(query)
        : genres.size === 0 ||
          this.picked().has(artist.id) ||
          artist.genres.some((genre) => genres.has(genre)),
    );
  });

  /** Câte puncte mai aduce pasul curent; 0 dacă au fost deja primite. */
  protected readonly prize = computed(() => {
    const kinds: readonly string[] = STEP_KINDS[this.step()] ?? [];
    return (this.rewards()?.steps ?? [])
      .filter((step) => kinds.includes(step.kind) && !step.done)
      .reduce((sum, step) => sum + step.points, 0);
  });
  /** Pasul are un răspuns de salvat; altfel butonul îl sare. */
  protected readonly answered = computed(() => {
    switch (this.step()) {
      case 0: return this.chosenGenres().size > 0;
      case ARTISTS_STEP: return this.picked().size >= MIN_ARTISTS;
      case FAVOURITES_STEP: return this.picked().size >= MIN_ARTISTS && this.favourites().size > 0;
      case 3: return this.nights().size > 0;
      default: return !!this.city() || !!this.travel() || this.budget() !== undefined;
    }
  });
  /** Unul sau doi artiști nu ajung pentru un scor, deci nici nu se salvează. */
  protected readonly tooFew = computed(
    () => this.step() === ARTISTS_STEP && this.picked().size > 0 && this.picked().size < MIN_ARTISTS,
  );

  constructor() {
    // Rulează doar în browser; pe server nu există modale.
    afterRenderEffect(() => {
      const start = this.wanted();
      if (start === undefined) this.dialog().nativeElement.close();
      else void this.open(start);
    });
    inject(DestroyRef).onDestroy(() => clearInterval(this.ticking));
  }

  private async open(start: number) {
    let data: { account: AccountData | null; artists: ArtistOption[]; rewards: RewardsData | null };
    try {
      data = await firstValueFrom(
        forkJoin({
          account: this.http.get<AccountData | null>('/api/account'),
          artists: this.http.get<ArtistOption[]>('/api/artists'),
          rewards: this.http.get<RewardsData | null>('/api/rewards'),
        }),
      );
    } catch {
      return this.leave();
    }
    const { account, artists, rewards } = data;
    // Între timp utilizatorul a putut închide sau ieși din cont.
    if (!account || this.wanted() === undefined) return;
    const picked = new Set([...account.artists.map((a) => a.id), ...(account.found?.artists ?? [])]);
    // Cei deja bifați stau primii, ca să poată fi verificați; ordinea nu se mai schimbă la clic.
    this.artists.set(artists.sort((a, b) => +picked.has(b.id) - +picked.has(a.id)));
    this.account.set(account);
    this.rewards.set(rewards);
    this.shown.set(rewards?.points ?? 0);
    this.picked.set(picked);
    this.favourites.set(
      new Set(account.artists.filter((a) => a.weight === 1).slice(0, MAX_FAVOURITES).map((a) => a.id)),
    );
    this.chosenGenres.set(new Set(account.prefs.genres ?? []));
    this.nights.set(new Set(account.prefs.nights ?? []));
    this.city.set(account.city);
    this.travel.set(account.prefs.travel);
    this.budget.set(account.prefs.budget);
    this.query.set('');
    this.failed.set(false);
    this.backwards.set(false);
    this.saved = false;
    this.step.set(start);
    const dialog = this.dialog().nativeElement;
    if (!dialog.open) dialog.showModal();
    this.focusStep();
  }

  protected go(direction: 1 | -1) {
    this.backwards.set(direction < 0);
    // Fără artiști aleși nu ai dintre cine alege favoriți.
    const skipFavourites = this.picked().size < MIN_ARTISTS && this.step() + direction === FAVOURITES_STEP;
    this.step.update((step) => step + direction * (skipFavourites ? 2 : 1));
    this.failed.set(false);
    this.focusStep();
  }

  /** Salvează răspunsul pasului, arată punctele primite și trece mai departe. */
  protected async next() {
    if (this.busy() || this.tooFew()) return;
    let earned = 0;
    if (this.answered()) {
      this.busy.set(true);
      this.failed.set(false);
      try {
        earned = await this.saveStep();
        this.saved = true;
        if (earned > 0) await this.collect(earned);
      } catch {
        this.failed.set(true);
        return;
      } finally {
        this.busy.set(false);
      }
    }
    if (this.step() < LAST_STEP) return this.go(1);
    // Moneda are timp să se vadă înainte să se închidă modala.
    if (earned > 0 && !this.still()) await new Promise((done) => setTimeout(done, 900));
    await this.finish();
  }

  private saveStep(): Promise<number> {
    const put = async (url: string, body: unknown) =>
      (await firstValueFrom(this.http.put<{ earned: number }>(url, body))).earned;
    switch (this.step()) {
      case 0:
        return put('/api/account/preferences', { genres: [...this.chosenGenres()] });
      case ARTISTS_STEP:
      case FAVOURITES_STEP:
        return put('/api/account/taste', { picked: [...this.picked()], favourites: [...this.favourites()] });
      case 3:
        return put('/api/account/preferences', { nights: [...this.nights()] });
      default:
        return put('/api/account/preferences', {
          city: this.city(),
          ...(this.travel() && { travel: this.travel() }),
          ...(this.budget() !== undefined && { budget: this.budget() }),
        });
    }
  }

  /** Moneda sare lângă pușculiță, iar numărul urcă până la soldul nou. */
  private async collect(earned: number) {
    this.coins.pop(earned, this.purse()?.nativeElement);
    let rewards: RewardsData | null = null;
    try {
      rewards = await firstValueFrom(this.http.get<RewardsData | null>('/api/rewards'));
    } catch {
      // Punctele sunt deja date; fără soldul nou numărăm de la cel vechi.
    }
    if (rewards) this.rewards.set(rewards);
    this.tickTo(rewards?.points ?? this.shown() + earned);
  }

  private tickTo(target: number) {
    clearInterval(this.ticking);
    if (this.still() || target <= this.shown()) return this.shown.set(target);
    this.ticking = setInterval(() => {
      this.shown.update((value) => Math.min(target, value + 1));
      if (this.shown() >= target) clearInterval(this.ticking);
    }, 70);
  }

  private still() {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** Cititoarele de ecran anunță pasul nou, iar lista pornește de sus. */
  private focusStep() {
    afterNextRender(
      () => {
        const body = this.body()?.nativeElement;
        body?.scrollTo(0, 0);
        body?.querySelector('h2')?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  protected toggleGenre(genre: Genre) {
    this.chosenGenres.update((set) => toggled(set, genre));
  }

  protected toggleNight(night: Night) {
    this.nights.update((set) => toggled(set, night));
  }

  protected togglePicked(id: string) {
    this.picked.update((set) => toggled(set, id));
    if (!this.picked().has(id) && this.favourites().has(id)) this.toggleFavourite(id);
  }

  protected toggleFavourite(id: string) {
    if (!this.favourites().has(id) && this.favourites().size >= MAX_FAVOURITES) return;
    this.favourites.update((set) => toggled(set, id));
  }

  /** Al doilea clic pe aceeași variantă o scoate. */
  protected pickTravel(value: Travel) {
    this.travel.update((current) => (current === value ? undefined : value));
  }

  protected pickBudget(value: number) {
    this.budget.update((current) => (current === value ? undefined : value));
  }

  private async finish() {
    await this.session.load();
    // Venit dintr-o invitație: rămâne pe ea, ca să intre în grup.
    const path = this.router.url.split('?')[0]!;
    await this.router.navigateByUrl(path.startsWith('/grupuri/intra/') ? path : '/', { onSameUrlNavigation: 'reload' });
  }

  /** Escape, X sau „Mai târziu”: curățăm URL-ul, iar efectul de mai sus închide modala. */
  protected async leave() {
    if (this.wanted() === undefined) return;
    if (this.saved) {
      // Pașii deja salvați schimbă scorurile, deci pagina de dedesubt se recitește.
      this.saved = false;
      await this.session.load();
      return void (await this.router.navigateByUrl(this.router.url.split('?')[0]!, { onSameUrlNavigation: 'reload' }));
    }
    await this.router.navigate([], { queryParams: { gusturi: null }, queryParamsHandling: 'merge' });
  }
}

function toggled<T>(set: ReadonlySet<T>, value: T): ReadonlySet<T> {
  const next = new Set(set);
  if (!next.delete(value)) next.add(value);
  return next;
}
