import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideBriefcaseBusiness, LucideCalendarDays, LucideChartColumn, LucideSettings, LucideSlidersHorizontal, LucideWandSparkles, LucideWrench,
} from '@lucide/angular';
import type { ProfileData } from '@/domain/api';
import { I18n } from '../core/i18n';

/** Contul unui organizator: fără bilete, puncte sau gusturi muzicale, doar drumurile spre locurile lui de lucru. */
@Component({
  selector: 'app-organizer-profile',
  imports: [
    LucideBriefcaseBusiness, LucideCalendarDays, LucideChartColumn, LucideSettings, LucideSlidersHorizontal, LucideWandSparkles,
    LucideWrench, RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().organizerProfile;
    @let p = profile();
    <div class="ticket-shadow">
      <section class="ticket hero">
        <span class="face" aria-hidden="true">@if (p.photo) { <img [src]="p.photo" alt="" /> } @else { <svg lucideBriefcaseBusiness [size]="44"></svg> }</span>
        <div class="who">
          <p class="kicker">{{ t.kicker }}</p>
          <h1>{{ name() }}</h1>
          <p class="meta"><svg lucideCalendarDays [size]="16" aria-hidden="true"></svg> {{ i18n.t().profile.since(i18n.fullDate(p.since.slice(0, 10))) }}</p>
          <p class="muted">{{ t.note }}</p>
        </div>
        <div class="actions">
          <a class="button primary" routerLink="/organizator"><svg lucideSlidersHorizontal [size]="17" aria-hidden="true"></svg> {{ i18n.t().nav.organizer }}</a>
          <a class="button" routerLink="/setari"><svg lucideSettings [size]="17" aria-hidden="true"></svg> {{ i18n.t().profile.settings }}</a>
        </div>
      </section>
    </div>
    <nav class="work" [attr.aria-label]="t.work">
      <a class="panel" routerLink="/organizator/constructor"><svg lucideWandSparkles [size]="22" aria-hidden="true"></svg><b>{{ t.builder }}</b><span class="muted small">{{ t.builderNote }}</span></a>
      <a class="panel" routerLink="/organizator/vanzari"><svg lucideChartColumn [size]="22" aria-hidden="true"></svg><b>{{ t.sales }}</b><span class="muted small">{{ t.salesNote }}</span></a>
      <a class="panel" routerLink="/organizator/unelte"><svg lucideWrench [size]="22" aria-hidden="true"></svg><b>{{ t.tools }}</b><span class="muted small">{{ t.toolsNote }}</span></a>
    </nav>
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
    .hero {
      display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--space-5) 1.75rem; padding: 2.25rem;
      background: radial-gradient(70% 100% at 100% 0, color-mix(in srgb, var(--color-no) 22%, transparent), transparent 70%), var(--color-surface);
    }
    .face {
      display: grid; place-items: center; width: 7.5rem; height: 7.5rem; overflow: hidden; border-radius: var(--radius-lg); color: var(--color-no);
      background: color-mix(in srgb, var(--color-no) 14%, var(--color-surface-active)); box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-no) 55%, transparent);
    }
    .face img { width: 100%; height: 100%; object-fit: cover; }
    .who { display: grid; gap: 10px; min-width: 0; }
    .kicker { font-size: var(--text-xs); font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--color-no); }
    h1 { font-size: clamp(2rem, 4.6vw, 3rem); line-height: 1; overflow-wrap: anywhere; }
    .meta { display: inline-flex; align-items: center; gap: 7px; font-size: var(--text-sm); color: var(--color-text-soft); }
    .actions { display: grid; gap: 10px; align-self: start; }
    .work { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: var(--space-4); }
    .work a { display: grid; gap: 6px; padding: 1.25rem; text-decoration: none; }
    .work a:hover { border-color: var(--color-no); }
    .work svg { color: var(--color-no); }
    @media (max-width: 760px) {
      .hero { grid-template-columns: minmax(0, 1fr); padding: 1.25rem; }
      .actions { grid-auto-flow: column; justify-content: start; }
    }
  `,
})
export class OrganizerProfile {
  readonly profile = input.required<ProfileData>();
  /** Numele din sesiune: organizatorul demo are unul tradus. */
  readonly name = input.required<string>();
  protected readonly i18n = inject(I18n);
}
