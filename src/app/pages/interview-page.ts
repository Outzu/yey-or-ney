import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { AccountData, ArtistOption } from '@/domain/api';
import { normalizeCode } from '@/domain/group';
import { MAX_FAVOURITES, MIN_ARTISTS } from '@/domain/taste';
import { fold } from '@/domain/text';
import { GENRES, type Genre } from '@/domain/types';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { YouTubeConnect } from '../ui/youtube-connect';

@Component({
  selector: 'app-interview-page',
  imports: [RouterLink, YouTubeConnect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './interview-page.css',
  template: `
    @let t = i18n.t().interview;
    <h1 class="gradient-text">{{ t.title }}</h1>
    @if (!account()) {
      <p class="note"><a class="button primary" routerLink="/cont">{{ i18n.t().nav.signIn }}</a></p>
    } @else {
      @if (account()?.youtubeArtists; as found) {
        <p class="panel found" role="status">{{ i18n.t().youtube.found(found.length) }}</p>
      } @else if (account()?.canConnectYouTube) {
        <app-youtube-connect class="panel found" />
      }
      <fieldset>
        <legend>{{ t.genresTitle }}</legend>
        <div class="chips">
          @for (genre of genres; track genre) {
            <label><input type="checkbox" [checked]="chosenGenres().has(genre)" (change)="toggleGenre(genre)" /><span>{{ i18n.t().genres[genre] }}</span></label>
          }
        </div>
      </fieldset>

      <fieldset>
        <legend>{{ t.artistsTitle }}</legend>
        <input #search class="field" type="search" [attr.aria-label]="t.search" [placeholder]="t.search" (input)="query.set(search.value)" />
        <div class="chips">
          @for (artist of visible(); track artist.id) {
            <label><input type="checkbox" [checked]="picked().has(artist.id)" (change)="togglePicked(artist.id)" /><span>{{ artist.name }}</span></label>
          } @empty { <p class="note">{{ t.noResults }}</p> }
        </div>
      </fieldset>

      @if (picked().size >= min) {
        <fieldset>
          <legend>{{ t.favouritesTitle }}</legend>
          <p class="note">{{ t.favouritesNote }}</p>
          <div class="chips">
            @for (artist of pickedArtists(); track artist.id) {
              <label>
                <input type="checkbox" [checked]="favourites().has(artist.id)" (change)="toggleFavourite(artist.id)"
                  [disabled]="!favourites().has(artist.id) && favourites().size >= max" />
                <span>{{ artist.name }}</span>
              </label>
            }
          </div>
        </fieldset>
      }

      <div class="footer">
        <button class="button primary" type="button" [disabled]="picked().size < min || busy()" (click)="save()">{{ t.save }}</button>
        <span aria-live="polite">{{ t.picked(picked().size) }}</span>
        @if (failed()) { <span role="alert">{{ i18n.t().account.failed }}</span> }
      </div>
    }
  `,
})
export class InterviewPage {
  readonly account = input.required<AccountData | null>();
  readonly artists = input.required<ArtistOption[]>();
  /** Venit dintr-o invitație: după salvare, utilizatorul se întoarce la ea. */
  readonly cod = input<string>();

  protected readonly i18n = inject(I18n);
  private readonly session = inject(Session);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  protected readonly genres = GENRES;
  protected readonly min = MIN_ARTISTS;
  protected readonly max = MAX_FAVOURITES;
  protected readonly query = signal('');
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected readonly chosenGenres = signal<ReadonlySet<Genre>>(new Set());
  protected readonly picked = linkedSignal<ReadonlySet<string>>(
    () =>
      new Set([
        ...(this.account()?.artists.map((a) => a.id) ?? []),
        ...(this.account()?.youtubeArtists ?? []),
      ]),
  );
  protected readonly favourites = linkedSignal<ReadonlySet<string>>(
    () =>
      new Set(
        this.account()?.artists.filter((a) => a.weight === 1).slice(0, MAX_FAVOURITES).map((a) => a.id),
      ),
  );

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
    const title = inject(Title);
    effect(() => title.setTitle(`${this.i18n.t().interview.title} · Yey or Ney`));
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
      const code = normalizeCode(this.cod() ?? '');
      await this.router.navigateByUrl(code ? `/grupuri/intra/${code}` : '/');
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}

function toggled<T>(set: ReadonlySet<T>, value: T): ReadonlySet<T> {
  const next = new Set(set);
  if (!next.delete(value)) next.add(value);
  return next;
}
