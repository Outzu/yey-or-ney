import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideHeart, LucideMessageSquare } from '@lucide/angular';
import type { PublicGroupData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { ArtistFace } from './artist-face';

/** Postările, ca o rolă de bilete: perforată la capete, cu linie de rupere între ele. */
@Component({
  selector: 'app-group-posts',
  imports: [ArtistFace, LucideHeart, LucideMessageSquare, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().groups;
    <ul class="ticket-shadow">
      @for (post of posts(); track $index; let i = $index) {
        <li class="ticket">
          <header>
            <app-artist-face [artist]="post" />
            <div>
              <p><strong>{{ post.name }}</strong>&ngsp;<small>· {{ t.demoTag }}</small></p>
              <p class="meta">
                @if (post.event; as event) {
                  {{ t.postAt }} <a [routerLink]="['/evenimente', event.slug]">{{ event.title }}</a> <span class="badge">{{ t.beforeEvent }}</span>
                }
                <time [attr.datetime]="post.date">{{ i18n.shortDates(post.date, post.date) }}</time>
              </p>
            </div>
          </header>
          <p class="text">{{ post.text[i18n.locale()] }}</p>
          <div class="foot">
            <span role="img" [attr.aria-label]="t.likes(post.likes)"><svg lucideHeart [size]="19" aria-hidden="true"></svg> {{ post.likes }}</span>
            @if (post.comments.length > 0) {
              <button type="button" [attr.aria-label]="t.comments(post.comments.length)" [attr.aria-expanded]="open() === i" [attr.aria-controls]="'comentarii-' + i" (click)="open.set(open() === i ? -1 : i)">
                <svg lucideMessageSquare [size]="19" aria-hidden="true"></svg> {{ post.comments.length }}
              </button>
            }
          </div>
          <div class="drop" [id]="'comentarii-' + i" [class.open]="open() === i" [attr.inert]="open() === i ? null : ''">
            <div>
              @for (comment of post.comments; track $index) { <p><b>{{ comment.name }}</b> {{ comment.text[i18n.locale()] }}</p> }
            </div>
          </div>
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: block; }
    li {
      --n: 11px;
      --tl: radial-gradient(circle var(--n) at 0 0, #0000 calc(100% - 0.5px), #000 100%) left top;
      --tr: radial-gradient(circle var(--n) at 100% 0, #0000 calc(100% - 0.5px), #000 100%) right top;
      --bl: radial-gradient(circle var(--n) at 0 100%, #0000 calc(100% - 0.5px), #000 100%) left bottom;
      --br: radial-gradient(circle var(--n) at 100% 100%, #0000 calc(100% - 0.5px), #000 100%) right bottom;
      --rest: 51% calc(100% - var(--notch));
      padding: 24px 28px; border: 0; border-radius: 0;
    }
    li + li { border-top: 2px dashed var(--color-perforation); }
    li:not(:first-child, :last-child) {
      mask: var(--tl) / 51% 51% no-repeat, var(--tr) / 51% 51% no-repeat, var(--bl) / 51% 51% no-repeat, var(--br) / 51% 51% no-repeat;
    }
    li:first-child:not(:last-child) {
      mask:
        var(--bite-top) left top / var(--notch-gap) var(--strip) round no-repeat, var(--corners) top / 100% var(--strip) no-repeat,
        var(--bl) / var(--rest) no-repeat, var(--br) / var(--rest) no-repeat;
    }
    li:last-child:not(:first-child) {
      mask:
        var(--tl) / var(--rest) no-repeat, var(--tr) / var(--rest) no-repeat,
        var(--bite-bottom) left bottom / var(--notch-gap) var(--strip) round no-repeat, var(--corners) bottom / 100% var(--strip) no-repeat;
    }
    header { display: flex; align-items: center; gap: 12px; }
    header div { display: grid; gap: 2px; min-width: 0; }
    app-artist-face { flex: none; width: 2.75rem; border-radius: 50%; }
    small, .meta { color: var(--color-text-muted); font-size: var(--text-sm); }
    .meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; }
    .meta a { color: var(--color-text); font-weight: 600; text-decoration: none; }
    .meta a:hover { color: var(--color-go); }
    .text { margin-top: 12px; font-weight: 500; white-space: pre-wrap; }
    .foot { display: flex; align-items: center; gap: 4px; margin: 14px -8px 0; padding-top: 8px; border-top: 1px solid var(--color-line); }
    .foot > * { display: inline-flex; align-items: center; gap: 8px; min-width: var(--tap); min-height: var(--tap); padding: 0 12px; background: none; border: 0; border-radius: var(--radius-pill); color: var(--color-text-muted); font-size: var(--text-sm); font-weight: 600; }
    .foot button:hover, .foot [aria-expanded="true"] { background: var(--color-surface-raised); color: var(--color-text); }
    .drop { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 0.4s cubic-bezier(0.2, 0.7, 0.2, 1); }
    .drop.open { grid-template-rows: 1fr; }
    .drop > div { display: grid; gap: 6px; min-height: 0; overflow: hidden; opacity: 0; transition: opacity var(--ease); }
    .drop.open > div { opacity: 1; }
    .drop p { font-size: var(--text-sm); }
    .drop p:first-child { margin-top: 10px; }
    .drop b { margin-right: 6px; }
    @media (max-width: 720px) { li { --n: 9px; padding: 22px 20px; } }
    @media (prefers-reduced-motion: reduce) { .drop, .drop > div { transition: none; } }
  `,
})
export class GroupPosts {
  readonly posts = input.required<PublicGroupData['posts']>();
  protected readonly i18n = inject(I18n);
  protected readonly open = signal(-1);
}
