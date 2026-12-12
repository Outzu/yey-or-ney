import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import {
  LucideCalendarPlus, LucideImagePlus, LucideMessageSquareText, LucideSend, LucideStar, LucideX,
} from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import type { FeedData } from '@/domain/api';
import { EARN, MAX_PHOTOS, MAX_POST } from '@/domain/feed';
import { Coins } from '../core/coins';
import { feedTexts } from '../core/feed-texts';
import { toJpeg } from '../core/photo';
import { Session } from '../core/session';

/** Căsuța de scris o postare sau o recenzie: în feed și pe pagina unui eveniment. */
@Component({
  selector: 'app-feed-composer',
  imports: [LucideCalendarPlus, LucideImagePlus, LucideMessageSquareText, LucideSend, LucideStar, LucideX],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = texts().feed;
  <section class="panel composer" [attr.aria-label]="t.compose">
    <div class="me">
      <span class="avatar" aria-hidden="true">
        @if (session.current().user?.photo; as src) { <img [src]="src" alt="" /> } @else { {{ session.current().user?.name.charAt(0) }} }
      </span>
      <div><h2>{{ groupId() ? t.composeGroup : review() ? t.composeReview : t.composePost }}</h2><p class="muted small">{{ session.current().user?.name }}@if (fixed() && feed().event; as event) { · {{ event.title }} }</p></div>
    </div>
    <form (submit)="$event.preventDefault(); publish(text)">
      @if (!groupId()) {
      <div class="kind" role="group" [attr.aria-label]="t.kind">
        <button type="button" [attr.aria-pressed]="!review()" (click)="review.set(false)">
          <svg lucideMessageSquareText [size]="16" aria-hidden="true"></svg> {{ t.post }}
        </button>
        <button type="button" [attr.aria-pressed]="review()" [disabled]="reviewable().length === 0" (click)="review.set(true)">
          <svg lucideStar [size]="16" aria-hidden="true"></svg> {{ t.review }}
        </button>
      </div>

      }
      @if (fixed() || groupId()) {
    } @else if (review() || withEvent()) {
        <div class="pick">
          <label for="post-event">{{ t.event }}</label>
          <select id="post-event" class="field" (change)="slug.set($any($event.target).value)">
            @for (option of options(); track option.slug) {
              <option [value]="option.slug" [selected]="option.slug === chosen()">{{ option.title }}</option>
            }
          </select>
          @if (!review()) {
            <button class="clear" type="button" [attr.aria-label]="t.removeEvent" (click)="withEvent.set(false)">
              <svg lucideX [size]="16" aria-hidden="true"></svg>
            </button>
          }
        </div>
      } @else {
        <button class="add-event" type="button" (click)="withEvent.set(true)">
          <svg lucideCalendarPlus [size]="16" aria-hidden="true"></svg> {{ t.addEvent }}
        </button>
      }

      @if (review()) {
        <fieldset class="rate">
          <legend class="visually-hidden">{{ t.stars }}</legend>
          @for (n of five; track n) {
            <label [attr.title]="t.star(n)">
              <input type="radio" name="stars" class="visually-hidden" [checked]="stars() === n" (change)="stars.set(n)" />
              <svg lucideStar [size]="26" [class.on]="(stars() ?? 0) >= n" aria-hidden="true"></svg>
              <span class="visually-hidden">{{ t.star(n) }}</span>
            </label>
          }
          <span class="verdict" aria-hidden="true">{{ stars() ? t.verdicts[stars()! - 1] : t.stars }}</span>
        </fieldset>
      }
      @if (review() || !(fixed() || groupId())) { <p class="note">{{ review() ? t.reviewNote(reviewPoints) : t.postNote }}</p> }

      <div class="box">
        <label class="visually-hidden" for="post-text">{{ t.text }}</label>
        <textarea #text id="post-text" rows="3" required [maxLength]="maxPost" [placeholder]="t.placeholder"></textarea>
        <div class="tools">
          <label class="tool" [class.full]="photos().length >= maxPhotos">
            <svg lucideImagePlus [size]="16" aria-hidden="true"></svg> {{ t.photos }}
            @if (photos().length) { <b>{{ photos().length }}/{{ maxPhotos }}</b> }
            <input #file type="file" accept="image/*" multiple class="visually-hidden" [disabled]="photos().length >= maxPhotos" (change)="pick(file)" />
          </label>
          @for (photo of photos(); track photo.url) {
            <span class="thumb">
              <img [src]="photo.url" alt="" />
              <button type="button" [attr.aria-label]="t.removePhoto" (click)="drop(photo.url)"><svg lucideX [size]="12" aria-hidden="true"></svg></button>
            </span>
          }
          <button class="button primary send" type="submit" [disabled]="busy()">{{ busy() ? t.publishing : t.publish }} <svg lucideSend [size]="16" aria-hidden="true"></svg></button>
        </div>
      </div>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    </form>
  </section>
  `,
  styles: `
    :host { display: block; }
    .composer {
      display: grid; gap: 14px; padding: 20px 22px 22px;
      background: radial-gradient(120% 90% at 0 0, color-mix(in srgb, var(--color-no) 9%, transparent), transparent 55%), var(--color-surface);
    }
    .me { display: flex; align-items: center; gap: 12px; }
    .me h2 { margin: 0; font-size: 16.5px; letter-spacing: -0.01em; }
    .avatar {
      display: grid; place-items: center; flex: none; width: 44px; height: 44px; overflow: hidden; border-radius: 50%; font-weight: 800;
      background: var(--color-surface-raised); box-shadow: 0 0 0 2px var(--color-surface), 0 0 0 3.5px color-mix(in srgb, var(--color-no) 70%, transparent);
    }
    .avatar img { width: 100%; height: 100%; object-fit: cover; }
    form { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: start; gap: 14px; }
    .kind { display: inline-flex; gap: 4px; padding: 4px; border-radius: var(--radius-pill); background: rgb(255 255 255 / 0.05); box-shadow: inset 0 0 0 0.6px rgb(255 255 255 / 0.12); }
    .kind button, .add-event, .tool {
      display: inline-flex; align-items: center; gap: 7px; min-height: var(--tap); padding: 0 16px; border: 0; border-radius: var(--radius-pill);
      background: none; color: var(--color-text-muted); font: inherit; font-size: var(--text-sm); font-weight: 700; cursor: pointer;
    }
    .kind [aria-pressed="true"] { background: var(--color-text); color: var(--color-bg); }
    .kind :disabled { opacity: 0.45; cursor: not-allowed; }
    .add-event { width: 100%; border: 1px dashed rgb(255 255 255 / 0.22); font-weight: 600; }
    .add-event:hover { color: var(--color-text); border-color: var(--color-go); }
    .pick { display: flex; align-items: center; gap: 10px; width: 100%; font-size: var(--text-sm); }
    .pick label { color: var(--color-text-muted); }
    .pick select { flex: 1; min-width: 0; border-radius: var(--radius-pill); }
    .clear { display: grid; place-items: center; flex: none; width: var(--tap); height: var(--tap); border: 0; border-radius: var(--radius-sm); background: rgb(255 255 255 / 0.06); color: var(--color-text-muted); cursor: pointer; }
    .clear:hover { color: var(--color-text); }
    .rate { display: flex; flex-wrap: wrap; align-items: center; margin: 0; padding: 2px 16px 2px 8px; border: 1px solid var(--color-line); border-radius: var(--radius-pill); background: var(--color-surface-raised); }
    .rate label { display: grid; place-items: center; min-height: var(--tap); padding-inline: 4px; color: var(--color-line-strong); cursor: pointer; }
    .rate label:hover { transform: scale(1.12); }
    .rate label:focus-within { outline: 2px solid var(--color-go); border-radius: var(--radius-sm); }
    .rate .on { color: var(--color-maybe); fill: currentColor; }
    .verdict { margin-left: 8px; font-size: var(--text-sm); font-weight: 700; }
    .note { font-size: var(--text-sm); color: var(--color-text-muted); }
    .box { width: 100%; border: 1px solid var(--color-line-strong); border-radius: 22px; background: rgb(0 0 0 / 0.28); overflow: hidden; }
    .box:has(textarea:focus) { border-color: var(--color-no); box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-no) 20%, transparent); }
    textarea { display: block; width: 100%; min-height: 92px; max-height: 320px; padding: 16px 18px 8px; border: 0; outline: 0; background: none; color: inherit; font: inherit; resize: none; field-sizing: content; }
    .tools { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 8px 8px 12px; }
    .tool { border: 1px solid var(--color-line-strong); background: var(--color-surface-raised); color: var(--color-text); font-weight: 600; }
    .tool:hover, .tool:focus-within { border-color: var(--color-no); color: var(--color-no); }
    .tool.full { opacity: 0.45; cursor: not-allowed; }
    .tool b { font-size: var(--text-xs); color: var(--color-no); }
    .thumb { position: relative; width: 44px; height: 44px; }
    .thumb img { width: 100%; height: 100%; object-fit: cover; border-radius: 10px; }
    .thumb button { position: absolute; top: -6px; right: -6px; display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%; background: rgb(0 0 0 / 0.8); color: #fff; cursor: pointer; }
    .send { margin-left: auto; gap: 8px; border-radius: var(--radius-pill); }
    @media (max-width: 560px) { .composer { padding: 16px; } }
    .error { color: var(--color-no); font-weight: 600; }
  `,
})
export class FeedComposer {
  readonly feed = input.required<FeedData>();
  /** Pe pagina unui eveniment postarea e mereu despre el, deci nu mai e nimic de ales. */
  readonly fixed = input(false);
  /** În grup: postarea rămâne pe pagina grupului, fără eveniment sau stele. */
  readonly groupId = input<string>();
  readonly posted = output<void>();

  protected readonly texts = feedTexts();
  protected readonly session = inject(Session);
  private readonly http = inject(HttpClient);
  private readonly coins = inject(Coins);
  protected readonly five = [1, 2, 3, 4, 5];
  protected readonly maxPost = MAX_POST;
  protected readonly reviewPoints = EARN.review;
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly maxPhotos = MAX_PHOTOS;
  protected readonly review = signal(false);
  /** Pe pagina unui eveniment, postarea pornește cu el ales. */
  protected readonly withEvent = linkedSignal(() => !!this.feed().event);
  protected readonly slug = linkedSignal(() => this.feed().event?.slug ?? '');
  protected readonly stars = signal<number | null>(null);
  protected readonly photos = signal<{ file: File; url: string }[]>([]);
  protected readonly reviewable = computed(() => {
    const events = this.feed().postable.filter((event) => event.reviewable);
    const only = this.fixed() ? this.feed().event?.slug : undefined;
    return only ? events.filter((event) => event.slug === only) : events;
  });
  protected readonly options = computed(() => (this.review() ? this.reviewable() : this.feed().postable));
  protected readonly chosen = computed(() => {
    const options = this.options();
    return (options.find((event) => event.slug === this.slug()) ?? options[0])?.slug ?? null;
  });

  protected pick(field: HTMLInputElement) {
    const added = [...(field.files ?? [])].map((file) => ({ file, url: URL.createObjectURL(file) }));
    // Golit, ca aceeași poză să poată fi aleasă din nou după ce a fost scoasă.
    field.value = '';
    const all = [...this.photos(), ...added];
    all.slice(MAX_PHOTOS).forEach((photo) => URL.revokeObjectURL(photo.url));
    this.photos.set(all.slice(0, MAX_PHOTOS));
  }

  protected drop(url: string) {
    URL.revokeObjectURL(url);
    this.photos.update((photos) => photos.filter((photo) => photo.url !== url));
  }

  protected async publish(field: HTMLTextAreaElement) {
    const text = field.value.trim();
    const t = this.texts().feed;
    if (!text) return;
    if (this.review() && !this.stars()) return void this.error.set(t.needStars);
    this.busy.set(true);
    this.error.set('');
    try {
      const { id, earned } = await firstValueFrom(
        this.http.post<{ id: string; earned?: number }>('/api/feed/posts', {
          text,
          ...(this.groupId() && { groupId: this.groupId() }),
          slug: this.groupId() ? null : this.fixed() ? (this.feed().event?.slug ?? null) : this.review() || this.withEvent() ? this.chosen() : null,
          stars: this.review() ? this.stars() : null,
        }),
      );
      this.coins.pop(earned, field.form?.querySelector('[type=submit]'));
      const failed = await this.upload(id);
      field.value = '';
      this.photos().forEach((photo) => URL.revokeObjectURL(photo.url));
      this.photos.set([]);
      this.stars.set(null);
      this.review.set(false);
      this.posted.emit();
      // Postarea e deja publică, deci spunem doar ce lipsește; o nouă trimitere ar dubla-o.
      if (failed) this.error.set(t.photoFailed);
    } catch (error) {
      const code = error instanceof HttpErrorResponse ? error.error?.error : undefined;
      this.error.set(t.errors[code] ?? t.failed);
    } finally {
      this.busy.set(false);
    }
  }

  /** Pozele pleacă pe rând, ca să rămână în ordinea aleasă. */
  private async upload(id: string): Promise<boolean> {
    try {
      for (const { file } of this.photos()) {
        await firstValueFrom(
          this.http.post(`/api/feed/posts/${id}/photos`, await toJpeg(file), { headers: { 'Content-Type': 'image/jpeg' } }),
        );
      }
      return false;
    } catch {
      return true;
    }
  }
}
