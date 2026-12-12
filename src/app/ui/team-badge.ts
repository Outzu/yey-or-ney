import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { REAL_CRESTS, TEAMS, type TeamId } from '@/domain/teams';

/** Sigla clubului sau, fără ea, un scut desenat de noi în culorile lui. Mărimea o dă părintele. */
@Component({
  selector: 'app-team-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    @let b = badge();
    @if (real) { <img [src]="'/teams/' + team() + '.png'" alt="" loading="lazy" /> } @else {
    <svg viewBox="0 0 64 72">
      <defs><clipPath [attr.id]="'scut-' + team()"><path [attr.d]="shield" /></clipPath></defs>
      <g [attr.clip-path]="'url(#scut-' + team() + ')'">
        <rect width="64" height="72" [attr.fill]="b.main" />
        @switch (b.pattern) {
          @case ('stripes') { @for (x of [12, 36]; track x) { <rect [attr.x]="x" width="12" height="72" [attr.fill]="b.second" /> } <rect x="60" width="12" height="72" [attr.fill]="b.second" /> }
          @case ('halves') { <rect x="32" width="32" height="72" [attr.fill]="b.second" /> }
          @case ('sash') { <path d="M-6 52 52-6h20L-6 72Z" [attr.fill]="b.second" /> }
          @case ('band') { <rect y="10" width="64" height="9" [attr.fill]="b.second" /><rect y="51" width="64" height="5" [attr.fill]="b.second" /> }
        }
        <rect y="24" width="64" height="23" fill="#0b0b10" />
      </g>
      <path [attr.d]="shield" fill="none" stroke="#fff" stroke-opacity="0.85" stroke-width="2.5" />
      <text x="32" y="41.5" text-anchor="middle" fill="#fff" [attr.font-size]="b.short.length > 3 ? 14 : 18">{{ b.short }}</text>
    </svg>
    }
  `,
  styles: `
    :host { display: block; }
    svg { display: block; width: 100%; height: auto; }
    img { display: block; width: 100%; aspect-ratio: 8 / 9; object-fit: contain; }
    text { font-family: var(--font-display); font-weight: 900; letter-spacing: -0.02em; }
  `,
})
export class TeamBadge {
  readonly team = input.required<TeamId>();
  protected readonly real = REAL_CRESTS;
  protected readonly badge = computed(() => TEAMS[this.team()]);
  protected readonly shield = 'M32 2 60 9v30c0 15-12 25-28 31C16 64 4 54 4 39V9Z';
}
