import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCrown, LucideMusic2, LucideUsers } from '@lucide/angular';
import type { PublicGroupSummary } from '@/domain/api';
import { I18n } from '../core/i18n';

/** Biletul unui grup public: poza în loc de afiș, iar pe cotor câți membri are. */
@Component({
  selector: 'app-public-group-card',
  imports: [LucideCrown, LucideMusic2, LucideUsers, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let g = group();
    @let t = i18n.t().groups;
    <article class="ticket">
      <div class="photo">
        @if (g.photo; as photo) { <img [src]="photo" alt="" width="240" height="240" loading="lazy" /> }
        @else { <svg lucideUsers [size]="44" aria-hidden="true"></svg> }
        <b aria-hidden="true">{{ rank() }}</b>
      </div>
      <div class="body">
        @if (g.demo) { <span class="badge">{{ g.unofficial ? t.demoBadgeReal : t.demoBadge }}</span> }
        <h3><a [routerLink]="['/grupuri', g.id]">{{ g.name }}</a></h3>
        @if (g.owner; as owner) {
          <p class="meta"><svg lucideCrown [size]="16" aria-hidden="true"></svg> {{ t.by(owner) }} @if (g.demo) { <em>{{ t.influencer }}</em> }</p>
        }
        @if (g.description; as text) { <p class="about">{{ text[i18n.locale()] }}</p> }
        @if (g.artists.length > 0) {
          <ul [attr.aria-label]="t.listensTitle">
            @for (artist of g.artists; track artist) { <li><svg lucideMusic2 [size]="14" aria-hidden="true"></svg> {{ artist }}</li> }
          </ul>
        }
      </div>
      <p class="stub">
        <b>{{ i18n.count(g.members) }}</b>
        <span>{{ t.countLabel(g.members) }}</span>
        @if (g.posts > 0) { <small>{{ t.posts(g.posts) }}</small> }
      </p>
    </article>
  `,
  styles: `
    article { position: relative; display: grid; grid-template-columns: 10rem 1fr auto; transition: border-color var(--ease), translate var(--ease); }
    article:hover { translate: 0 -2px; border-color: var(--color-line-strong); }
    .photo { position: relative; display: grid; place-items: center; min-height: 9rem; margin: 6px; overflow: hidden; border-radius: var(--radius-md); background: linear-gradient(135deg, color-mix(in srgb, var(--color-no) 35%, transparent), color-mix(in srgb, var(--color-go) 30%, transparent)); }
    .photo img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .photo b { position: absolute; top: 8px; left: 8px; padding: 3px 10px; background: var(--color-overlay); border-radius: var(--radius-pill); font: 700 0.8rem/1.4 var(--font-display); }
    .body { display: grid; align-content: center; gap: 8px; min-width: 0; padding: 16px 20px; }
    h3 { font-size: 1.375rem; font-weight: 750; overflow-wrap: anywhere; }
    h3 a { text-decoration: none; }
    h3 a::after { content: ""; position: absolute; inset: 0; border-radius: var(--radius-lg); }
    h3 a:focus-visible { outline: none; }
    h3 a:focus-visible::after { outline: 2px solid var(--color-go); outline-offset: -8px; }
    .meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 7px; color: var(--color-text-soft); font-size: var(--text-sm); }
    .meta svg { color: var(--color-text-muted); }
    em { color: var(--color-no); font-style: normal; font-weight: 650; }
    .about { color: var(--color-text-soft); font-size: var(--text-sm); }
    ul { display: flex; flex-wrap: wrap; gap: 6px; }
    li { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; background: var(--color-surface-raised); border: 1px solid var(--color-line); border-radius: var(--radius-pill); font-size: var(--text-sm); font-weight: 500; }
    li svg { color: var(--color-no); }
    .stub { display: grid; align-content: center; justify-items: center; min-width: 9.5rem; padding: 16px 24px; border-left: 2px dashed var(--color-perforation); color: var(--color-text-muted); font-size: var(--text-sm); text-align: center; }
    .stub b { color: var(--color-text); font: 800 1.5rem/1.2 var(--font-display); }
    .stub small { margin-top: 6px; color: var(--color-maybe); font-size: var(--text-xs); font-weight: 600; }
    @media (max-width: 720px) {
      article { grid-template-columns: 6.5rem minmax(0, 1fr); }
      .photo { align-self: start; aspect-ratio: 1; min-height: 0; }
      ul { display: none; }
      .badge { font-size: 0.625rem; }
      .body { padding: 14px 16px 14px 10px; }
      h3 { font-size: 1.2rem; }
      .stub { grid-column: 1 / -1; display: flex; align-items: baseline; gap: 6px; margin-inline: 16px; padding: 10px 0 18px; border-left: 0; border-top: 2px dashed var(--color-perforation); }
      .stub b { font-size: 1.125rem; }
      .stub small { margin: 0 0 0 auto; }
    }
  `,
})
export class PublicGroupCard {
  readonly group = input.required<PublicGroupSummary>();
  readonly rank = input.required<number>();
  protected readonly i18n = inject(I18n);
}
