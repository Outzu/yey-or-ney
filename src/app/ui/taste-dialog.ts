import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { LucideArrowLeft, LucideArrowRight, LucideCheck, LucideX } from '@lucide/angular';
import { firstValueFrom, forkJoin } from 'rxjs';
import type { AccountData, ArtistOption } from '@/domain/api';
import { MAX_FAVOURITES, MIN_ARTISTS } from '@/domain/taste';
import { fold } from '@/domain/text';
import { GENRES, type Genre } from '@/domain/types';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { ArtistFace } from './artist-face';
import { MusicConnect } from './music-connect';

const ARTISTS_STEP = 2;

/**
 * Chestionarul de gusturi. Se deschide peste orice pagină când URL-ul conține
 * ?gusturi, deci butonul Înapoi îl închide, iar serverul îl poate deschide după login.
 */
@Component({
  selector: 'app-taste-dialog',
  imports: [
    ArtistFace, LucideArrowLeft, LucideArrowRight, LucideCheck, LucideX, MusicConnect,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './taste-dialog.css',
  templateUrl: './taste-dialog.html',
})
export class TasteDialog {
  protected readonly i18n = inject(I18n);
  private readonly session = inject(Session);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly body = viewChild<ElementRef<HTMLElement>>('body');

  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  /** Pasul de start cerut de URL sau undefined când modala trebuie să stea închisă. */
  private readonly wanted = computed(() => {
    const value = this.params()?.get('gusturi');
    if (!value || !this.session.current().user) return undefined;
    return value === 'artisti' ? ARTISTS_STEP : 0;
  });

  protected readonly steps = 4;
  protected readonly genres = GENRES;
  protected readonly min = MIN_ARTISTS;
  protected readonly max = MAX_FAVOURITES;

  protected readonly account = signal<AccountData | undefined>(undefined);
  private readonly artists = signal<ArtistOption[]>([]);
  protected readonly step = signal(0);
  protected readonly backwards = signal(false);
  protected readonly query = signal('');
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected readonly chosenGenres = signal<ReadonlySet<Genre>>(new Set());
  protected readonly picked = signal<ReadonlySet<string>>(new Set());
  protected readonly favourites = signal<ReadonlySet<string>>(new Set());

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

  constructor() {
    // Rulează doar în browser; pe server nu există modale.
    afterRenderEffect(() => {
      const start = this.wanted();
      if (start === undefined) this.dialog().nativeElement.close();
      else void this.open(start);
    });
  }

  private async open(start: number) {
    let data: { account: AccountData | null; artists: ArtistOption[] };
    try {
      data = await firstValueFrom(
        forkJoin({
          account: this.http.get<AccountData | null>('/api/account'),
          artists: this.http.get<ArtistOption[]>('/api/artists'),
        }),
      );
    } catch {
      return this.leave();
    }
    const { account, artists } = data;
    // Între timp utilizatorul a putut închide sau ieși din cont.
    if (!account || this.wanted() === undefined) return;
    const picked = new Set([...account.artists.map((a) => a.id), ...(account.found?.artists ?? [])]);
    // Cei deja bifați stau primii, ca să poată fi verificați; ordinea nu se mai schimbă la clic.
    this.artists.set(artists.sort((a, b) => +picked.has(b.id) - +picked.has(a.id)));
    this.account.set(account);
    this.picked.set(picked);
    this.favourites.set(
      new Set(account.artists.filter((a) => a.weight === 1).slice(0, MAX_FAVOURITES).map((a) => a.id)),
    );
    this.chosenGenres.set(new Set());
    this.query.set('');
    this.failed.set(false);
    this.backwards.set(false);
    this.step.set(start);
    const dialog = this.dialog().nativeElement;
    if (!dialog.open) dialog.showModal();
    this.focusStep();
  }

  protected go(direction: 1 | -1) {
    this.backwards.set(direction < 0);
    this.step.update((step) => step + direction);
    this.focusStep();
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

  protected togglePicked(id: string) {
    this.picked.update((set) => toggled(set, id));
    if (!this.picked().has(id) && this.favourites().has(id)) this.toggleFavourite(id);
  }

  protected toggleFavourite(id: string) {
    this.favourites.update((set) => toggled(set, id));
  }

  protected async save() {
    this.busy.set(true);
    this.failed.set(false);
    try {
      const body = { picked: [...this.picked()], favourites: [...this.favourites()] };
      await firstValueFrom(this.http.put('/api/account/taste', body));
      await this.session.load();
      // Venit dintr-o invitație: rămâne pe ea, ca să intre în grup.
      const path = this.router.url.split('?')[0]!;
      await this.router.navigateByUrl(path.startsWith('/grupuri/intra/') ? path : '/');
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }

  /** Escape, X sau „Mai târziu”: curățăm URL-ul, iar efectul de mai sus închide modala. */
  protected async leave() {
    if (this.wanted() === undefined) return;
    await this.router.navigate([], { queryParams: { gusturi: null }, queryParamsHandling: 'merge' });
  }
}

function toggled<T>(set: ReadonlySet<T>, value: T): ReadonlySet<T> {
  const next = new Set(set);
  if (!next.delete(value)) next.add(value);
  return next;
}
