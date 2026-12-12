import {
  ChangeDetectionStrategy, Component, effect, inject, input,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { LucideStar } from '@lucide/angular';
import type { FeedData } from '@/domain/api';
import { feedTexts } from '../core/feed-texts';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { FeedComposer } from '../ui/feed-composer';
import { FeedPostCard } from '../ui/feed-post';
import { SignInPanel } from '../ui/sign-in-panel';

@Component({
  selector: 'app-feed-page',
  imports: [
    FeedComposer, FeedPostCard, LucideStar, RouterLink, SignInPanel,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let f = feed();
    @let t = texts().feed;
    <div class="head">
      @if (f.event; as event) {
        <h1>{{ t.filtered(event.title) }}</h1>
        <a routerLink="/feed">{{ t.all }}</a>
      } @else {
        <h1 class="hero">{{ t.title }}</h1>
        <p class="muted">{{ t.lead }}</p>
      }
    </div>

    @if (!f.signedIn) {
      <app-sign-in-panel>{{ t.signIn }}</app-sign-in-panel>
    } @else {
      <app-feed-composer [feed]="f" (posted)="reload()" />
    }

    @for (group of f.events; track group.slug ?? group.posts[0]!.id) {
      <section class="event" [attr.aria-labelledby]="group.slug ? 'e-' + group.slug : null" [attr.aria-label]="group.slug ? null : t.loose">
        @if (group.slug) {
        <div class="event-head">
          <h2 [id]="'e-' + group.slug"><a [routerLink]="['/evenimente', group.slug]">{{ group.title }}</a></h2>
          <p class="muted small">
            {{ i18n.shortDates(group.startDate, group.endDate) }} · {{ t.posts(group.posts.length) }}
            @if (group.average !== null) {
              · <span class="average"><svg lucideStar [size]="14" aria-hidden="true"></svg> {{ t.average(group.average) }}</span>, {{ t.reviews(group.reviews) }}
            }
          </p>
        </div>
        }
        <ul class="posts ticket-shadow">
          @for (post of group.posts; track post.id; let first = $first, last = $last) {
            <li><app-feed-post [post]="post" [signedIn]="f.signedIn" [roll]="first && last ? 'only' : first ? 'first' : last ? 'last' : 'middle'" (changed)="reload()" /></li>
          }
        </ul>
      </section>
    } @empty {
      <p class="muted">{{ t.empty }}</p>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 46rem); justify-content: center; gap: var(--space-5); }
    .head { display: grid; gap: var(--space-2); }
    .hero { font-family: var(--font-display); font-size: var(--text-hero); font-weight: 900; letter-spacing: -0.04em; line-height: 1.05; }
    .event { display: grid; gap: 12px; margin-top: var(--space-4); }
    .event-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; margin: 0 4px; }
    .event-head h2 { font-size: 17px; font-weight: 750; letter-spacing: -0.015em; }
    .event-head h2 a { text-decoration: none; }
    .event-head h2 a:hover { text-decoration: underline; }
    .average { display: inline-flex; align-items: center; gap: 3px; color: var(--color-maybe); font-weight: 700; }
    .average svg { fill: currentColor; }
    .posts { display: grid; }
  `,
})
export class FeedPage {
  readonly feed = input.required<FeedData>();

  protected readonly i18n = inject(I18n);
  protected readonly texts = feedTexts();
  protected readonly session = inject(Session);
  private readonly router = inject(Router);

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.texts().feed.title} · Yey or Ney`));
  }

  /** Recitește feed-ul și sesiunea (o recenzie poate aduce puncte, deci o notificare nouă). */
  protected async reload() {
    await this.session.load();
    await this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
  }
}
