import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { FeedData } from '@/domain/api';
import { feedTexts } from '../core/feed-texts';
import { Session } from '../core/session';
import { FeedComposer } from './feed-composer';
import { FeedPostCard } from './feed-post';

/** Postările scrise în grup de membrii lui; membrii au și căsuța de scris. */
@Component({
  selector: 'app-group-feed',
  imports: [FeedComposer, FeedPostCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = texts().feed;
    @if (feed(); as f) {
      @if (canPost() && f.signedIn) { <app-feed-composer [feed]="f" [groupId]="groupId()" (posted)="reload()" /> }
      @if (posts().length > 0) {
        <ul class="ticket-shadow">
          @for (post of posts(); track post.id; let first = $first, last = $last) {
            <li><app-feed-post [post]="post" [signedIn]="f.signedIn" [roll]="first && last ? 'only' : first ? 'first' : last ? 'last' : 'middle'" (changed)="reload()" /></li>
          }
        </ul>
      } @else if (canPost()) {
        <p class="muted">{{ t.groupEmpty }}</p>
      }
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
    :host:empty { display: none; }
    ul { display: grid; }
  `,
})
export class GroupFeed {
  readonly groupId = input.required<string>();
  readonly canPost = input(false);
  protected readonly texts = feedTexts();
  protected readonly feed = signal<FeedData | null>(null);
  protected readonly posts = computed(() =>
    (this.feed()?.events ?? []).flatMap((group) => group.posts).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);

  constructor() {
    effect(() => void this.load(this.groupId()));
  }

  private async load(id: string) {
    try {
      this.feed.set(await firstValueFrom(this.http.get<FeedData>('/api/feed', { params: { grup: id } })));
    } catch {
      // Pagina grupului rămâne întreagă și fără postări.
    }
  }

  protected async reload() {
    await this.session.load();
    await this.load(this.groupId());
  }
}
