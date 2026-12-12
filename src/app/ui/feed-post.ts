import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output, signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideHeart, LucideMessageCircle, LucideStar, LucideTicket, LucideTrash2 } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import type { FeedPost } from '@/domain/api';
import { MAX_COMMENT } from '@/domain/feed';
import { ago, feedTexts } from '../core/feed-texts';
import { I18n } from '../core/i18n';

/** O postare sau o recenzie: autor, stele, poză, aprecieri și comentarii. */
@Component({
  selector: 'app-feed-post',
  imports: [LucideHeart, LucideMessageCircle, LucideStar, LucideTicket, LucideTrash2, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let p = post();
    @let t = texts().feed;
    @let locale = i18n.locale();
    <article class="ticket" [class]="'ticket ' + roll()">
      <header>
        <span class="avatar" aria-hidden="true">
          @if (p.author.photo) { <img [src]="p.author.photo" alt="" loading="lazy" /> } @else { {{ p.author.name.charAt(0) }} }
        </span>
        <p class="who">
          <strong>{{ p.author.name }}</strong>
          @if (p.author.demo) { <span class="tag">{{ t.demo }}</span> }
          <span class="tag ticket"><svg lucideTicket [size]="12" aria-hidden="true"></svg> {{ t.verified }}</span>
          <span class="muted">{{ p.stars ? t.reviewed : t.posted }} · <time [attr.datetime]="p.createdAt">{{ ago(p.createdAt, locale) }}</time></span>
        </p>
        @if (p.isMine) {
          <button class="icon-button" type="button" [attr.aria-label]="t.delete" [disabled]="busy()" (click)="remove()">
            <svg lucideTrash2 [size]="16" aria-hidden="true"></svg>
          </button>
        }
      </header>

      @if (p.stars; as stars) {
        <p class="stars" role="img" [attr.aria-label]="t.star(stars)">
          @for (n of five; track n) { <svg lucideStar [size]="18" [class.on]="n <= stars" aria-hidden="true"></svg> }
        </p>
      }
      <p class="text">{{ p.text }}</p>
      @if (p.photo) { <img class="photo" [src]="p.photo" [alt]="t.photoAlt(p.author.name)" loading="lazy" /> }

      <div class="actions">
        @if (signedIn()) {
          <button class="like" type="button" [attr.aria-pressed]="liked()" [disabled]="busy()" (click)="toggleLike()">
            <svg lucideHeart [size]="17" aria-hidden="true"></svg> {{ likes() }}
            <span class="visually-hidden">{{ liked() ? t.unlike : t.like }}</span>
          </button>
        } @else {
          <a class="like" routerLink="/cont" [attr.aria-label]="t.like + ', ' + t.likes(likes())">
            <svg lucideHeart [size]="17" aria-hidden="true"></svg> {{ likes() }}
          </a>
        }
        <span class="count"><svg lucideMessageCircle [size]="17" aria-hidden="true"></svg> {{ t.comments(p.comments.length) }}</span>
      </div>

      @if (p.comments.length > 0) {
        <ul class="comments">
          @for (c of p.comments; track c.id) {
            <li>
              <strong>{{ c.author.name }}</strong>
              @if (c.author.demo) { <span class="tag">{{ t.demo }}</span> }
              <span class="muted small"><time [attr.datetime]="c.createdAt">{{ ago(c.createdAt, locale) }}</time></span>
              <p>{{ c.text }}</p>
            </li>
          }
        </ul>
      }

      @if (!signedIn()) {
        <p class="muted small"><a routerLink="/cont">{{ t.commentSignIn }}</a></p>
      } @else if (!p.canComment) {
        <p class="muted small">{{ t.commentNoTicket }}</p>
      } @else {
        <form (submit)="$event.preventDefault(); send(field)">
          <label class="visually-hidden" [attr.for]="'c-' + p.id">{{ t.comment }}</label>
          <input #field class="field" [id]="'c-' + p.id" type="text" [maxLength]="maxComment" required [placeholder]="t.comment" />
          <button class="button" type="submit" [disabled]="busy()">{{ t.send }}</button>
        </form>
      }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    </article>
  `,
  styles: `
    /* Postările unui eveniment sunt o rolă de bilete: sus și jos perforată, iar între ele colțuri rotunjite decupate. */
    article {
      --hole: 9px;
      --hole-tl: radial-gradient(circle var(--hole) at 0 0, #0000 calc(100% - 0.5px), #000 100%);
      --hole-tr: radial-gradient(circle var(--hole) at 100% 0, #0000 calc(100% - 0.5px), #000 100%);
      --hole-bl: radial-gradient(circle var(--hole) at 0 100%, #0000 calc(100% - 0.5px), #000 100%);
      --hole-br: radial-gradient(circle var(--hole) at 100% 100%, #0000 calc(100% - 0.5px), #000 100%);
      display: grid; gap: var(--space-3); padding: 22px 20px; border: 0; border-radius: 0;
    }
    article:not(.only, .first) { border-top: 2px dashed var(--color-perforation); }
    .first {
      mask:
        var(--bite-top) left top / var(--notch-gap) var(--strip) round no-repeat,
        var(--corners) top / 100% var(--strip) no-repeat,
        var(--hole-bl) left bottom / 51% calc(100% - var(--notch)) no-repeat,
        var(--hole-br) right bottom / 51% calc(100% - var(--notch)) no-repeat;
    }
    .middle {
      mask:
        var(--hole-tl) left top / 51% 51% no-repeat, var(--hole-tr) right top / 51% 51% no-repeat,
        var(--hole-bl) left bottom / 51% 51% no-repeat, var(--hole-br) right bottom / 51% 51% no-repeat;
    }
    .last {
      mask:
        var(--hole-tl) left top / 51% calc(100% - var(--notch)) no-repeat,
        var(--hole-tr) right top / 51% calc(100% - var(--notch)) no-repeat,
        var(--bite-bottom) left bottom / var(--notch-gap) var(--strip) round no-repeat,
        var(--corners) bottom / 100% var(--strip) no-repeat;
    }
    header { display: flex; align-items: center; gap: var(--space-3); }
    .avatar {
      display: grid; place-items: center; flex: none; width: 40px; height: 40px; overflow: hidden; border-radius: 50%;
      background: var(--color-surface-raised); border: 1px solid var(--color-line-strong); font-weight: 800; text-transform: uppercase;
    }
    .avatar img { width: 100%; height: 100%; object-fit: cover; }
    .who { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; flex: 1; min-width: 0; font-size: var(--text-sm); }
    .tag { padding: 1px 7px; border: 1px solid var(--color-line-strong); border-radius: var(--radius-pill); color: var(--color-text-muted); font-size: var(--text-xs); }
    .tag.ticket { display: inline-flex; align-items: center; gap: 4px; border-color: color-mix(in srgb, var(--color-go) 40%, transparent); color: var(--color-go); }
    .icon-button { display: grid; place-items: center; width: var(--tap); height: var(--tap); background: none; border: 0; color: var(--color-text-muted); border-radius: 50%; }
    .icon-button:hover { color: var(--color-no); background: var(--color-surface-raised); }
    .stars { display: flex; gap: 2px; color: var(--color-line-strong); }
    .stars .on { color: var(--color-maybe); fill: currentColor; }
    .text { white-space: pre-line; overflow-wrap: anywhere; }
    .photo { width: 100%; max-height: 32rem; object-fit: cover; border-radius: var(--radius-md); border: 1px solid var(--color-line); }
    .photo { aspect-ratio: 16 / 9; border: 0; border-radius: 14px; }
    .actions { display: flex; align-items: center; gap: 4px; margin-inline: -8px; padding-top: 8px; border-top: 1px solid var(--color-line); }
    .like, .count {
      display: inline-flex; align-items: center; gap: 6px; height: 40px; padding: 0 12px 0 10px; color: var(--color-text-muted);
      font-size: var(--text-sm); font-weight: 650; font-variant-numeric: tabular-nums; text-decoration: none;
    }
    .like { background: transparent; border: 0; border-radius: var(--radius-pill); cursor: pointer; transition: background-color var(--ease), color var(--ease); }
    .like:hover { background: rgb(255 255 255 / 0.06); color: var(--color-text); }
    .like[aria-pressed="true"] { color: #ff4f8b; }
    .like[aria-pressed="true"] svg { fill: currentColor; }
    .comments { display: grid; gap: var(--space-3); padding: var(--space-3) 0 0 var(--space-4); border-top: 1px solid var(--color-line); }
    .comments li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; font-size: var(--text-sm); }
    .comments p { flex-basis: 100%; overflow-wrap: anywhere; }
    form { display: flex; gap: var(--space-2); }
    form input { flex: 1; min-width: 0; }
    .error { color: var(--color-no); font-weight: 600; font-size: var(--text-sm); }
  `,
})
export class FeedPostCard {
  readonly post = input.required<FeedPost>();
  readonly signedIn = input(false);
  /** Locul în rola de bilete a evenimentului: dă marginile perforate sau decupate. */
  readonly roll = input<'only' | 'first' | 'middle' | 'last'>('only');
  /** Comentariul sau ștergerea schimbă feed-ul, deci pagina îl reîncarcă. */
  readonly changed = output<void>();

  protected readonly i18n = inject(I18n);
  protected readonly texts = feedTexts();
  private readonly http = inject(HttpClient);
  protected readonly five = [1, 2, 3, 4, 5];
  protected readonly maxComment = MAX_COMMENT;
  protected readonly ago = ago;
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  // Aprecierea se schimbă pe loc, fără să reîncărcăm tot feed-ul; la reîncărcare vine din nou de la server.
  private readonly override = linkedSignal(() => ({ liked: this.post().liked, likes: this.post().likes }));
  protected readonly liked = computed(() => this.override().liked);
  protected readonly likes = computed(() => this.override().likes);

  protected async toggleLike() {
    await this.run(async () => {
      const result = await firstValueFrom(
        this.http.post<{ liked: boolean; likes: number }>(`/api/feed/posts/${this.post().id}/like`, {}),
      );
      this.override.set(result);
    });
  }

  protected async send(field: HTMLInputElement) {
    const text = field.value.trim();
    if (!text) return;
    await this.run(async () => {
      await firstValueFrom(this.http.post(`/api/feed/posts/${this.post().id}/comments`, { text }));
      field.value = '';
      this.changed.emit();
    });
  }

  protected async remove() {
    if (!confirm(this.texts().feed.deleteConfirm)) return;
    await this.run(async () => {
      await firstValueFrom(this.http.delete(`/api/feed/posts/${this.post().id}`));
      this.changed.emit();
    });
  }

  private async run(action: () => Promise<void>) {
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
    } catch (error) {
      const t = this.texts().feed;
      const code = error instanceof HttpErrorResponse ? error.error?.error : undefined;
      this.error.set(t.errors[code] ?? t.failed);
    } finally {
      this.busy.set(false);
    }
  }
}
