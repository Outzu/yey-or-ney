import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { LucideMapPin, LucideMicVocal, LucideTarget, LucideUsers } from '@lucide/angular';
import type { AudienceData } from '@/domain/organizer';
import { I18n } from '../core/i18n';
import { organizerPanelTexts } from '../core/organizer-panel-texts';

/** Publicul potrivit pentru un line-up: câți oameni din comunitățile publice s-ar potrivi, cine îi aduce și de unde vin. */
@Component({
  selector: 'app-organizer-audience-page',
  imports: [LucideMapPin, LucideMicVocal, LucideTarget, LucideUsers, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './organizer.css',
  template: `
    @let t = texts().audience;
    @let a = audience();
    <a class="back" routerLink="/organizator">← {{ texts().nav.back }}</a>
    <header class="hero">
      <div>
        <p class="kicker">{{ t.title }}</p>
        <h1 class="title">{{ a.title }}</h1>
        <p class="muted">{{ a.draft ? t.draft : t.event }}@if (a.city) { · {{ a.city }} }</p>
      </div>
      <div class="actions">
        @if (a.draft) { <a class="button" routerLink="/organizator/constructor" [queryParams]="{ ciorna: a.id }">{{ t.edit }}</a> }
      </div>
    </header>

    <ul class="kpis au-kpis">
      <li class="kpi good"><svg lucideTarget aria-hidden="true"></svg><strong>{{ i18n.count(a.reach) }}</strong><span>{{ t.reach }}</span></li>
      <li class="kpi"><svg lucideUsers aria-hidden="true"></svg><strong>{{ share() }}%</strong><span>{{ t.share(i18n.count(a.pool)) }}</span></li>
      <li class="kpi"><svg lucideMicVocal aria-hidden="true"></svg><strong class="word">{{ a.artists[0]?.name ?? '–' }}</strong><span>{{ t.topArtist }}</span></li>
      <li class="kpi"><svg lucideMapPin aria-hidden="true"></svg><strong class="word">{{ a.cities[0]?.city ?? '–' }}</strong><span>{{ t.topCity }}</span></li>
    </ul>

    @if (!a.reach) { <p class="notice">{{ t.none }}</p> }

    <div class="au-grid">
      <section class="card">
        <h2>{{ t.communities }}</h2>
        <ul class="au-bars">
          @for (s of a.segments; track s.id) {
            <li>
              <div class="au-row"><a [routerLink]="['/grupuri', s.id]">{{ s.name }}</a><b [attr.data-verdict]="s.verdict">{{ s.score }}%</b></div>
              <div class="au-bar"><i [attr.data-verdict]="s.verdict" [style.width.%]="s.score"></i></div>
              <p class="small muted">{{ t.of(i18n.count(s.reach), i18n.count(s.members)) }}</p>
            </li>
          }
        </ul>
      </section>
      <section class="card">
        <h2>{{ t.artists }}</h2>
        <ul class="au-bars">
          @for (one of a.artists.slice(0, 8); track one.name) {
            <li>
              <div class="au-row"><span>{{ one.name }}</span><b>{{ i18n.count(one.reach) }}</b></div>
              <div class="au-bar"><i [style.width.%]="(one.reach / top(a.artists)) * 100"></i></div>
            </li>
          } @empty { <li class="muted">{{ t.empty }}</li> }
        </ul>
      </section>
      <section class="card">
        <h2>{{ t.cities }}</h2>
        <ul class="au-bars">
          @for (one of a.cities.slice(0, 8); track one.city) {
            <li>
              <div class="au-row"><span>{{ one.city }}</span><b>{{ i18n.count(one.reach) }}</b></div>
              <div class="au-bar"><i class="city" [style.width.%]="(one.reach / top(a.cities)) * 100"></i></div>
            </li>
          } @empty { <li class="muted">{{ t.empty }}</li> }
        </ul>
      </section>
    </div>
    <p class="muted small au-note">{{ t.note }}</p>
  `,
  styles: `
    :host { display: grid; gap: 18px; }
    .back { color: var(--color-text-muted); font-size: var(--text-sm); text-decoration: none; }
    .kpi .word { font-size: 22px; line-height: 1.2; }
    .au-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; align-items: start; }
    .au-bars { display: grid; gap: 14px; margin: 0; padding: 0; list-style: none; }
    .au-bars p { margin: 4px 0 0; }
    .au-row { display: flex; justify-content: space-between; gap: 10px; margin-bottom: 6px; font-weight: 600; }
    .au-row a { color: inherit; }
    .au-row b { font-variant-numeric: tabular-nums; }
    .au-row b[data-verdict='go'] { color: var(--color-go); }
    .au-row b[data-verdict='maybe'] { color: var(--color-maybe); }
    .au-row b[data-verdict='no'] { color: var(--color-text-muted); }
    .au-bar { height: 8px; overflow: hidden; border-radius: 999px; background: rgb(255 255 255 / 0.07); }
    .au-bar i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--color-go), var(--color-no)); }
    .au-bar i[data-verdict='maybe'] { background: var(--color-maybe); }
    .au-bar i[data-verdict='no'] { background: var(--color-text-muted); }
    .au-bar i.city { background: var(--color-no); }
    .au-note { max-width: 760px; }
    @media (max-width: 980px) { .au-grid { grid-template-columns: minmax(0, 1fr); } }
  `,
})
export class OrganizerAudiencePage {
  readonly audience = input.required<AudienceData>();
  protected readonly i18n = inject(I18n);
  protected readonly texts = organizerPanelTexts();
  protected readonly share = computed(() => {
    const { pool, reach } = this.audience();
    return pool ? Math.round((reach / pool) * 100) : 0;
  });

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.texts().audience.title} · Yey or Ney`));
  }

  protected top(list: readonly { reach: number }[]) {
    return Math.max(1, ...list.map((one) => one.reach));
  }
}
