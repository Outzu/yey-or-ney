import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideStar } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import type { FeedData } from '@/domain/api';
import { feedTexts } from '../core/feed-texts';
import { Session } from '../core/session';
import { FeedComposer } from './feed-composer';
import { FeedPostCard } from './feed-post';
import { SignInPanel } from './sign-in-panel';

/** Postările și recenziile unui eveniment, cu căsuța de scris, direct pe pagina lui. */
@Component({
  selector: 'app-event-feed',
  imports: [FeedComposer, FeedPostCard, LucideStar, RouterLink, SignInPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = texts().feed;
    @if (feed(); as f) {
      @if (group(); as g) {
        @if (g.average !== null) {
          <p class="muted small"><span class="average"><svg lucideStar [size]="14" aria-hidden="true"></svg> {{ t.average(g.average) }}</span>, {{ t.reviews(g.reviews) }}</p>
        }
      }
      @if (f.signedIn) { <app-feed-composer [feed]="f" [fixed]="true" (posted)="reload()" /> }
      @else { <app-sign-in-panel>{{ t.signIn }}</app-sign-in-panel> }
      @if (group(); as g) {
        <ul class="ticket-shadow">
          @for (post of g.posts; track post.id; let first = $first, last = $last) {
            <li><app-feed-post [post]="post" [signedIn]="f.signedIn" [roll]="first && last ? 'only' : first ? 'first' : last ? 'last' : 'middle'" (changed)="reload()" /></li>
          }
        </ul>
      } @else {
        <p class="muted">{{ t.eventEmpty }}</p>
      }
      <a class="small" routerLink="/feed">{{ t.eventAll }}</a>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
    ul { display: grid; }
    .average { display: inline-flex; align-items: center; gap: 3px; color: var(--color-maybe); font-weight: 700; }
    .average svg { fill: currentColor; }
    a { color: var(--color-text-muted); }
  `,
})
export class EventFeed {
  readonly slug = input.required<string>();
  protected readonly texts = feedTexts();
  protected readonly feed = signal<FeedData | null>(null);
  protected readonly group = computed(() => this.feed()?.events.find((group) => group.slug === this.slug()) ?? null);
  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);

  constructor() {
    effect(() => void this.load(this.slug()));
  }

  private async load(slug: string) {
    try {
      this.feed.set(await firstValueFrom(this.http.get<FeedData>('/api/feed', { params: { eveniment: slug } })));
    } catch {
      // Pagina evenimentului rămâne întreagă și fără postări.
    }
  }

  /** O recenzie poate aduce puncte, deci se recitește și sesiunea. */
  protected async reload() {
    await this.session.load();
    await this.load(this.slug());
  }
}
