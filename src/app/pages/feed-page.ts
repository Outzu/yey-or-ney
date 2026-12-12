import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { LucideImagePlus, LucideStar, LucideTicket } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import type { FeedData } from '@/domain/api';
import { EARN, MAX_POST } from '@/domain/feed';
import { feedTexts } from '../core/feed-texts';
import { I18n } from '../core/i18n';
import { toJpeg } from '../core/photo';
import { Session } from '../core/session';
import { FeedPostCard } from '../ui/feed-post';

@Component({
  selector: 'app-feed-page',
  imports: [FeedPostCard, LucideImagePlus, LucideStar, LucideTicket, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let f = feed();
    @let t = texts().feed;
    <div class="head">
      @if (filtered(); as event) {
        <h1>{{ t.filtered(event.title) }}</h1>
        <a routerLink="/feed">{{ t.all }}</a>
      } @else {
        <h1 class="hero">{{ t.title }}</h1>
        <p class="muted">{{ t.lead }}</p>
      }
    </div>

    <section class="panel composer" [attr.aria-label]="t.compose">
      @if (!f.signedIn) {
        <p>{{ t.signIn }}</p>
        <a class="button primary" routerLink="/cont">{{ i18n.t().nav.signIn }}</a>
      } @else if (f.canPostAt.length === 0) {
        <p class="note"><svg lucideTicket [size]="18" aria-hidden="true"></svg> {{ t.noTicket }}</p>
        <a class="button" routerLink="/evenimente">{{ t.buy }}</a>
      } @else {
        <h2>{{ t.compose }}</h2>
        <form (submit)="$event.preventDefault(); publish(event.value, text)">
          <label>{{ t.event }}
            <select #event class="field">
              @for (option of f.canPostAt; track option.slug) {
                <option [value]="option.slug" [selected]="option.slug === f.slug">{{ option.title }}</option>
              }
            </select>
          </label>
          <fieldset>
            <legend>{{ t.stars }}</legend>
            <div class="stars">
              <label class="none"><input type="radio" name="stars" [checked]="stars() === null" (change)="stars.set(null)" /> {{ t.noStars }}</label>
              @for (n of five; track n) {
                <label [attr.title]="t.star(n)">
                  <input type="radio" name="stars" class="visually-hidden" [checked]="stars() === n" (change)="stars.set(n)" />
                  <svg lucideStar [size]="26" [class.on]="(stars() ?? 0) >= n" aria-hidden="true"></svg>
                  <span class="visually-hidden">{{ t.star(n) }}</span>
                </label>
              }
            </div>
            <p class="note">{{ t.starsNote }} {{ t.reviewPoints(reviewPoints) }}</p>
          </fieldset>
          <label>{{ t.text }}
            <textarea #text class="field" rows="3" required [maxLength]="maxPost" [placeholder]="t.placeholder"></textarea>
          </label>
          <div class="photo-row">
            <label class="button file">
              <svg lucideImagePlus [size]="17" aria-hidden="true"></svg> {{ t.photo }}
              <input #file type="file" accept="image/*" class="visually-hidden" (change)="pick(file)" />
            </label>
            @if (preview(); as src) {
              <img class="preview" [src]="src" alt="" />
              <button class="button" type="button" (click)="pick(null); file.value = ''">{{ t.removePhoto }}</button>
            }
          </div>
          <button class="button primary" type="submit" [disabled]="busy()">{{ t.publish }}</button>
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        </form>
      }
    </section>

    @for (group of f.events; track group.slug) {
      <section class="event" [attr.aria-labelledby]="'e-' + group.slug">
        <div class="event-head">
          <h2 [id]="'e-' + group.slug"><a [routerLink]="['/evenimente', group.slug]">{{ group.title }}</a></h2>
          <p class="muted small">
            {{ i18n.shortDates(group.startDate, group.endDate) }} · {{ t.posts(group.posts.length) }}
            @if (group.average !== null) {
              · <span class="average"><svg lucideStar [size]="14" aria-hidden="true"></svg> {{ t.average(group.average) }}</span>, {{ t.reviews(group.reviews) }}
            }
          </p>
        </div>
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
    .composer { display: grid; justify-items: start; gap: var(--space-3); }
    .composer h2 { margin: 0; }
    form { display: grid; gap: var(--space-4); width: 100%; }
    label { display: grid; gap: var(--space-2); font-weight: 600; }
    textarea { resize: vertical; font: inherit; }
    fieldset { display: grid; gap: var(--space-2); margin: 0; padding: 0; border: 0; }
    legend { margin-bottom: var(--space-2); font-weight: 600; }
    .stars { display: flex; flex-wrap: wrap; align-items: center; gap: 2px; }
    .stars label { display: inline-flex; align-items: center; gap: 6px; min-height: var(--tap); padding-inline: 4px; cursor: pointer; font-weight: 500; color: var(--color-line-strong); }
    .stars label:focus-within { outline: 2px solid var(--color-go); border-radius: var(--radius-sm); }
    .stars .none { margin-right: var(--space-3); color: var(--color-text-soft); }
    .stars .on { color: var(--color-maybe); fill: currentColor; }
    .note { display: flex; align-items: flex-start; gap: var(--space-2); font-size: var(--text-sm); color: var(--color-text-muted); }
    .photo-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); }
    .file { display: inline-flex; cursor: pointer; }
    .file:focus-within { outline: 2px solid var(--color-go); }
    .preview { width: 5rem; height: 5rem; object-fit: cover; border-radius: var(--radius-sm); border: 1px solid var(--color-line); }
    .error { color: var(--color-no); font-weight: 600; }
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
  private readonly session = inject(Session);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly five = [1, 2, 3, 4, 5];
  protected readonly maxPost = MAX_POST;
  protected readonly reviewPoints = EARN.review;
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly stars = linkedSignal<FeedData, number | null>({ source: this.feed, computation: () => null });
  private readonly photo = signal<File | null>(null);
  protected readonly preview = signal<string | null>(null);
  protected readonly filtered = computed(() => {
    const { slug, events } = this.feed();
    return slug ? (events.find((event) => event.slug === slug) ?? null) : null;
  });

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.texts().feed.title} · Yey or Ney`));
  }

  protected pick(field: HTMLInputElement | null) {
    const file = field?.files?.[0] ?? null;
    const old = this.preview();
    if (old) URL.revokeObjectURL(old);
    this.photo.set(file);
    this.preview.set(file ? URL.createObjectURL(file) : null);
  }

  protected async publish(slug: string, field: HTMLTextAreaElement) {
    const text = field.value.trim();
    if (!text) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const { id } = await firstValueFrom(
        this.http.post<{ id: string }>('/api/feed/posts', { slug, text, stars: this.stars() }),
      );
      field.value = '';
      const file = this.photo();
      if (file) {
        const jpeg = await toJpeg(file);
        await firstValueFrom(this.http.put(`/api/feed/posts/${id}/photo`, jpeg, { headers: { 'Content-Type': 'image/jpeg' } }));
      }
      this.pick(null);
      await this.reload();
    } catch (error) {
      const t = this.texts().feed;
      const code = error instanceof HttpErrorResponse ? error.error?.error : undefined;
      this.error.set(t.errors[code] ?? t.failed);
    } finally {
      this.busy.set(false);
    }
  }

  /** Recitește feed-ul și sesiunea (o recenzie poate aduce puncte, deci o notificare nouă). */
  protected async reload() {
    await this.session.load();
    await this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
  }
}
