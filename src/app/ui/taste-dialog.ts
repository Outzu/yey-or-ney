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
  LucideArrowLeft, LucideArrowRight, LucideCheck, LucideDisc3, LucideDrama, LucideMicVocal, LucideTent, LucideThumbsDown,
  LucideThumbsUp, LucideX,
} from '@lucide/angular';
import { firstValueFrom, forkJoin } from 'rxjs';
import type { AccountData, ArtistOption, RewardsData } from '@/domain/api';
import {
  BUDGETS, MAX_FAVOURITES, MIN_ARTISTS, NIGHTS, QUESTION_IDS, QUESTIONS, TRAVEL, type Night, type Question, type Travel,
} from '@/domain/taste';
import { isTeam, TEAM_IDS, type TeamId } from '@/domain/teams';
import { fold } from '@/domain/text';
import { CITIES, type Genre } from '@/domain/types';
import { Coins } from '../core/coins';
import { I18n } from '../core/i18n';
import { quizTexts } from '../core/quiz-texts';
import { Session } from '../core/session';
import { ArtistFace } from './artist-face';
import { MusicConnect } from './music-connect';
import { TeamBadge } from './team-badge';

/** Un ecran: conectarea muzicii, echipa, câte o întrebare cu da și nu, apoi favoriții, seara și planurile. */
type Step = 'connect' | 'team' | Question | 'favourites' | 'nights' | 'plans';
const isQuestion = (step: Step): step is Question => Object.hasOwn(QUESTIONS, step);
/** Sub atâtea nume, lista încape pe ecran și nu are nevoie de căutare. */
const SEARCH_FROM = 12;

/**
 * Chestionarul de gusturi. Se deschide peste orice pagină când URL-ul conține
 * ?gusturi, deci butonul Înapoi îl închide, iar serverul îl poate deschide după login.
 * Fiecare pas se salvează când treci mai departe, iar serverul spune câte puncte a adus.
 */
@Component({
  selector: 'app-taste-dialog',
  imports: [
    ArtistFace, LucideArrowLeft, LucideArrowRight, LucideCheck, LucideDisc3, LucideDrama, LucideMicVocal, LucideTent,
    LucideThumbsDown, LucideThumbsUp, LucideX, MusicConnect, NgTemplateOutlet, TeamBadge,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./taste-dialog.css', './taste-dialog-steps.css'],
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
  /** Pasul de start cerut de URL sau undefined când modala trebuie să stea închisă. „artisti” sare direct la întrebări. */
  private readonly wanted = computed((): 'start' | 'artists' | undefined => {
    const value = this.params()?.get('gusturi');
    if (!value || !this.session.current().user) return undefined;
    return value === 'artisti' ? 'artists' : 'start';
  });

  protected readonly steps = computed((): Step[] => [
    ...(this.account()?.musicSources.length ? (['connect'] as const) : []),
    'team', ...QUESTION_IDS, 'favourites', 'nights', 'plans',
  ]);
  protected readonly teams = TEAM_IDS;
  protected readonly genresOf = (question: Question): readonly Genre[] => QUESTIONS[question];
  protected readonly nightKinds = NIGHTS;
  protected readonly cities = CITIES;
  protected readonly travels = TRAVEL;
  protected readonly budgets = BUDGETS;
  protected readonly max = MAX_FAVOURITES;

  protected readonly account = signal<AccountData | undefined>(undefined);
  private readonly artists = signal<ArtistOption[]>([]);
  private readonly rewards = signal<RewardsData | null>(null);
  /** Numărul din pușculiță; urcă punct cu punct până la soldul de pe server. */
  protected readonly shown = signal(0);
  protected readonly index = signal(0);
  protected readonly step = computed((): Step => this.steps()[this.index()] ?? 'plans');
  protected readonly question = computed(() => {
    const step = this.step();
    return isQuestion(step) ? step : undefined;
  });
  protected readonly backwards = signal(false);
  protected readonly query = signal('');
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected readonly team = signal<TeamId | 'none' | undefined>(undefined);
  protected readonly chosenGenres = signal<ReadonlySet<Genre>>(new Set());
  protected readonly refused = signal<ReadonlySet<Genre>>(new Set());
  /** Ce era deja salvat la artiști, ca să nu trimitem din nou aceeași listă la fiecare întrebare. */
  private savedPicks = '';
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
  /** Răspunsul la întrebarea curentă: da, nu sau încă nimic. */
  protected readonly answer = computed((): 'yes' | 'no' | undefined => {
    const genres = this.question() ? this.genresOf(this.question()!) : [];
    if (genres.some((genre) => this.chosenGenres().has(genre))) return 'yes';
    return genres.some((genre) => this.refused().has(genre)) ? 'no' : undefined;
  });
  /** Artiștii întrebării: cei al căror gen principal e printre cele bifate. Cei aleși rămân la vedere. */
  private readonly candidates = computed(() => {
    const question = this.question();
    if (!question) return [];
    const chosen = this.chosenGenres();
    return this.primary(question).filter(
      (artist) => this.picked().has(artist.id) || artist.genres.some((genre) => chosen.has(genre) && this.genresOf(question).includes(genre)),
    );
  });
  protected readonly searchable = computed(() => this.candidates().length > SEARCH_FROM || !!this.query());
  protected readonly visible = computed(() => {
    const query = fold(this.query().trim());
    return query ? this.candidates().filter((artist) => fold(artist.name).includes(query)) : this.candidates();
  });

  private reward(kind: string): number {
    const step = this.rewards()?.steps.find((known) => known.kind === kind);
    return step && !step.done ? step.points : 0;
  }
  /** Câte puncte mai aduce pasul curent; 0 dacă au fost deja primite. */
  protected readonly prize = computed(() => {
    const step = this.step();
    if (isQuestion(step)) return this.reward(`ask-${step}`);
    return step === 'plans' ? this.reward('plans') + this.reward('city') : this.reward(step);
  });
  /** Artiștii se plătesc o singură dată, de la trei în sus, indiferent la ce întrebări i-ai bifat. */
  protected readonly artistPrize = computed(() => this.reward('taste'));
  protected readonly artistsLeft = computed(() => Math.max(0, MIN_ARTISTS - this.picked().size));
  /** Pasul are un răspuns de salvat; altfel butonul îl sare. */
  protected readonly answered = computed(() => {
    switch (this.step()) {
      case 'connect': return !!this.account()?.found;
      case 'team': return this.team() !== undefined;
      case 'favourites': return this.picked().size > 0 && this.favourites().size > 0;
      case 'nights': return this.nights().size > 0;
      case 'plans': return !!this.city() || !!this.travel() || this.budget() !== undefined;
      default: return this.answer() !== undefined;
    }
  });

  constructor() {
    // Rulează doar în browser; pe server nu există modale.
    afterRenderEffect(() => {
      const start = this.wanted();
      if (start === undefined) this.dialog().nativeElement.close();
      else void this.open(start);
    });
    inject(DestroyRef).onDestroy(() => clearInterval(this.ticking));
  }

  protected teamName(id: TeamId) {
    return this.artists().find((artist) => artist.id === id)?.name ?? id;
  }

  /** Artiștii care țin de o întrebare, după genul principal, ca niciunul să nu apară de două ori. */
  private primary(question: Question) {
    return this.artists().filter((artist) => artist.genres[0] && this.genresOf(question).includes(artist.genres[0]));
  }

  private async open(start: 'start' | 'artists') {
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
    // Echipa are pasul ei; înainte se alegea printre artiști.
    const listed = account.artists.map((a) => a.id);
    const picked = new Set([...listed, ...(account.found?.artists ?? [])].filter((id) => !isTeam(id)));
    this.savedPicks = this.picksKey(listed);
    // Cei deja bifați stau primii, ca să poată fi verificați; ordinea nu se mai schimbă la clic.
    this.artists.set(artists.sort((a, b) => +picked.has(b.id) - +picked.has(a.id)));
    this.account.set(account);
    this.rewards.set(rewards);
    this.shown.set(rewards?.points ?? 0);
    this.picked.set(picked);
    this.favourites.set(
      new Set(account.artists.filter((a) => a.weight === 1 && !isTeam(a.id)).slice(0, MAX_FAVOURITES).map((a) => a.id)),
    );
    this.team.set(account.prefs.team ?? listed.find(isTeam));
    this.refused.set(new Set(account.prefs.refused ?? []));
    // Cine are deja artiști la o întrebare a răspuns, de fapt, cu da.
    const genres = new Set(account.prefs.genres ?? []);
    for (const question of QUESTION_IDS) {
      const known = this.genresOf(question);
      if (known.some((genre) => genres.has(genre))) continue;
      for (const artist of this.primary(question)) {
        if (picked.has(artist.id)) for (const genre of artist.genres) if (known.includes(genre)) genres.add(genre);
      }
    }
    this.chosenGenres.set(genres);
    this.refused.update((set) => new Set([...set].filter((genre) => !genres.has(genre))));
    this.nights.set(new Set(account.prefs.nights ?? []));
    this.city.set(account.city);
    this.travel.set(account.prefs.travel);
    this.budget.set(account.prefs.budget);
    this.query.set('');
    this.failed.set(false);
    this.backwards.set(false);
    this.saved = false;
    // Întors de la Spotify sau YouTube: rămâne la conectare, ca să vadă ce am găsit și să o poată adăuga și pe cealaltă.
    const first = start === 'artists' && !account.found ? this.steps().indexOf(QUESTION_IDS[0]!) : 0;
    this.index.set(first);
    const dialog = this.dialog().nativeElement;
    if (!dialog.open) dialog.showModal();
    this.focusStep();
  }

  protected go(direction: 1 | -1) {
    this.backwards.set(direction < 0);
    let next = this.index() + direction;
    // Cu cel mult trei artiști aleși, nu e nimic de ales între ei.
    if (this.steps()[next] === 'favourites' && this.picked().size <= MAX_FAVOURITES) next += direction;
    this.index.set(Math.max(0, Math.min(this.steps().length - 1, next)));
    this.query.set('');
    this.failed.set(false);
    this.focusStep();
  }

  /** Salvează răspunsul pasului, arată punctele primite și trece mai departe. */
  protected async next() {
    if (this.busy()) return;
    let earned = 0;
    if (this.answered() && this.step() !== 'connect') {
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
    if (this.index() < this.steps().length - 1) return this.go(1);
    // Moneda are timp să se vadă înainte să se închidă modala.
    if (earned > 0 && !this.still()) await new Promise((done) => setTimeout(done, 900));
    await this.finish();
  }

  private readonly picksKey = (picked: Iterable<string>) => [...picked].sort().join();

  private async put(url: string, body: unknown): Promise<number> {
    return (await firstValueFrom(this.http.put<{ earned: number }>(url, body))).earned;
  }

  /** Salvează artiștii doar dacă s-au schimbat. */
  private async savePicks(always = false): Promise<number> {
    const picked = [...this.picked()];
    const key = this.picksKey(picked);
    if (!always && key === this.savedPicks) return 0;
    // Cât timp încap toți printre favoriți, pasul cu favoriți se sare și lista lor rămâne cum a fost.
    const earned = await this.put('/api/account/taste', { picked, favourites: [...this.favourites()] });
    this.savedPicks = key;
    return earned;
  }

  private async saveStep(): Promise<number> {
    const preferences = (body: unknown) => this.put('/api/account/preferences', body);
    switch (this.step()) {
      case 'team':
        return (await preferences({ team: this.team() })) + (await this.savePicks());
      case 'favourites':
        return this.savePicks(true);
      case 'nights':
        return preferences({ nights: [...this.nights()] });
      case 'plans':
        return preferences({
          city: this.city(),
          ...(this.travel() && { travel: this.travel() }),
          ...(this.budget() !== undefined && { budget: this.budget() }),
        });
      default:
        return (await preferences({ genres: [...this.chosenGenres()], refused: [...this.refused()] })) + (await this.savePicks());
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

  protected pickTeam(id: TeamId) {
    this.team.update((current) => (current === id ? undefined : id));
  }

  /** „Nu țin cu nicio echipă” și „Nu” nu mai au nimic de completat, deci trec singure mai departe. */
  protected noTeam() {
    this.team.set('none');
    void this.next();
  }

  protected say(yes: boolean) {
    const question = this.question();
    if (!question || this.busy()) return;
    const genres = this.genresOf(question);
    if (yes) {
      if (this.answer() === 'yes') return;
      this.chosenGenres.update((set) => new Set([...set, ...genres]));
      this.refused.update((set) => new Set([...set].filter((genre) => !genres.includes(genre))));
      return;
    }
    this.chosenGenres.update((set) => new Set([...set].filter((genre) => !genres.includes(genre))));
    this.refused.update((set) => new Set([...set, ...genres]));
    const dropped = new Set(this.primary(question).map((artist) => artist.id));
    this.picked.update((set) => new Set([...set].filter((id) => !dropped.has(id))));
    this.favourites.update((set) => new Set([...set].filter((id) => !dropped.has(id))));
    void this.next();
  }

  /** Cel puțin un gen rămâne bifat: altfel răspunsul ar fi „nu”. */
  protected toggleGenre(genre: Genre) {
    const left = this.genresOf(this.question()!).filter((known) => this.chosenGenres().has(known));
    if (left.length === 1 && left[0] === genre) return;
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
