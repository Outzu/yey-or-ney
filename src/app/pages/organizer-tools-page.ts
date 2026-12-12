import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import {
  LucideArrowRight, LucideCalendarRange, LucideFileChartColumn, LucideLayoutDashboard, LucideMap, LucideSend, LucideTarget, LucideTicket,
  LucideWallet, LucideWandSparkles,
} from '@lucide/angular';
import type { OrganizerData } from '@/domain/organizer';
import { organizerPanelTexts } from '../core/organizer-panel-texts';

type Icon = 'builder' | 'program' | 'report' | 'sales' | 'publish' | 'tickets' | 'map' | 'audience';
interface Tool { id: Icon; ai: boolean; link: string[] | null }

/** Vitrina uneltelor de organizator: ce merge azi, cu legătură spre un eveniment potrivit, și ce e doar în lucru. */
@Component({
  selector: 'app-organizer-tools-page',
  imports: [
    LucideArrowRight, LucideCalendarRange, LucideFileChartColumn, LucideLayoutDashboard, LucideMap, LucideSend, LucideTarget, LucideTicket,
    LucideWallet, LucideWandSparkles, RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './organizer.css',
  template: `
    @let t = texts().tools;
    <section class="tl-hero">
      <p class="kicker">{{ t.kicker }}</p>
      <h1>{{ t.title }}</h1>
      <p class="tl-sub">{{ t.sub }}</p>
      <div class="tl-ctas">
        <a class="button primary" routerLink="/organizator"><svg lucideLayoutDashboard [size]="18" aria-hidden="true"></svg> {{ t.panel }}</a>
        <a class="button ghost ai" routerLink="/organizator/constructor"><svg lucideWandSparkles [size]="18" aria-hidden="true"></svg> {{ texts().panel.builder }}</a>
      </div>
      <p class="tl-count">
        <span><b>{{ live().length }}</b> {{ t.live }}</span><span><b>{{ lab.length }}</b> {{ t.lab }}</span><span><b>{{ aiCount() }}</b> {{ t.ai }}</span>
      </p>
    </section>

    <section class="tl-section">
      <div class="tl-head"><h2>{{ t.nowTitle }}</h2><p class="muted">{{ t.nowLead }}</p></div>
      <div class="tl-grid">
        @for (tool of live(); track tool.id) {
          <a class="tl-card live" [class.featured]="$first" [routerLink]="tool.link">
            <div class="tl-top">
              <span class="tl-icon" [attr.data-icon]="tool.id">
                @switch (tool.id) {
                  @case ('builder') { <svg lucideWandSparkles aria-hidden="true"></svg> }
                  @case ('program') { <svg lucideCalendarRange aria-hidden="true"></svg> }
                  @case ('report') { <svg lucideFileChartColumn aria-hidden="true"></svg> }
                  @case ('audience') { <svg lucideTarget aria-hidden="true"></svg> }
                  @case ('map') { <svg lucideMap aria-hidden="true"></svg> }
                  @case ('publish') { <svg lucideSend aria-hidden="true"></svg> }
                  @case ('tickets') { <svg lucideTicket aria-hidden="true"></svg> }
                  @default { <svg lucideWallet aria-hidden="true"></svg> }
                }
              </span>
              <span class="tl-badges">@if (tool.ai) { <span class="tl-badge ai">{{ t.badgeAi }}</span> }<span class="tl-badge live">{{ t.badgeLive }}</span></span>
            </div>
            <h3>{{ t.items[tool.id]![0] }}</h3>
            <p>{{ t.items[tool.id]![1] }}</p>
            <span class="tl-open">{{ t.open }} <svg lucideArrowRight aria-hidden="true"></svg></span>
          </a>
        }
      </div>
    </section>

    <section class="tl-section">
      <div class="tl-head"><h2>{{ t.labTitle }}</h2><p class="muted">{{ t.labLead }}</p></div>
      <div class="tl-grid">
        @for (tool of lab; track tool.id) {
          <div class="tl-card concept">
            <div class="tl-top">
              <span class="tl-icon">
                @switch (tool.id) {
                  @case ('publish') { <svg lucideSend aria-hidden="true"></svg> }
                  @default { <svg lucideTicket aria-hidden="true"></svg> }
                }
              </span>
              <span class="tl-badges"><span class="tl-badge soon">{{ t.badgeSoon }}</span></span>
            </div>
            <h3>{{ t.items[tool.id]![0] }}</h3>
            <p>{{ t.items[tool.id]![1] }}</p>
          </div>
        } @empty { <p class="muted">{{ t.labEmpty }}</p> }
      </div>
    </section>
  `,
  styles: `
    :host { gap: 0; }
    .tl-hero {
      position: relative; display: grid; justify-items: center; gap: 14px; margin: 10px 0 40px; padding: 56px 20px 46px; overflow: hidden;
      border-radius: 32px; text-align: center; box-shadow: 0 0 0 0.6px rgb(255 255 255 / 0.12);
      background:
        radial-gradient(60% 90% at 15% 0, color-mix(in srgb, var(--color-no) 28%, transparent), transparent 60%),
        radial-gradient(50% 80% at 90% 100%, color-mix(in srgb, var(--color-go) 16%, transparent), transparent 60%), var(--color-surface);
    }
    h1 { max-width: 820px; margin: 0; font: 900 clamp(32px, 5.4vw, 56px) / 1 var(--font-display); letter-spacing: -0.04em; overflow-wrap: anywhere; }
    .tl-sub { max-width: 640px; margin: 0; color: var(--color-text-muted); font-size: 17px; line-height: 1.5; }
    .tl-ctas { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 6px; }
    .tl-count { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin: 10px 0 0; }
    .tl-count span { padding: 6px 14px; border-radius: 999px; background: rgb(255 255 255 / 0.06); color: var(--color-text-muted); font-size: 13px; }
    .tl-count b { color: var(--color-text); }
    .tl-section { margin-bottom: 56px; }
    .tl-head { margin-bottom: 20px; }
    .tl-head h2 { margin: 0 0 6px; font-size: clamp(24px, 3vw, 32px); letter-spacing: -0.03em; }
    .tl-head p { max-width: 720px; margin: 0; }
    .tl-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
    .tl-card {
      position: relative; isolation: isolate; display: flex; flex-direction: column; gap: 12px; min-height: 240px; padding: 30px 28px 28px; overflow: hidden;
      border-radius: 20px; background: var(--color-surface); color: var(--color-text); text-decoration: none;
      box-shadow: 0 0 0 0.6px rgb(255 255 255 / 0.14), 0 16px 22px -14px rgb(0 0 0 / 0.45); transition: transform 0.25s;
    }
    .tl-card::before, .tl-card::after { content: ''; position: absolute; z-index: -1; width: 280px; aspect-ratio: 1; opacity: 0.8; pointer-events: none; transition: opacity 0.3s, transform 0.4s; }
    .tl-card::before { top: -140px; left: -140px; background: radial-gradient(closest-side, color-mix(in srgb, var(--color-go) 32%, transparent), color-mix(in srgb, var(--color-go) 10%, transparent) 55%, transparent); }
    .tl-card::after { right: -140px; bottom: -140px; background: radial-gradient(closest-side, color-mix(in srgb, var(--color-no) 34%, transparent), color-mix(in srgb, var(--color-no) 10%, transparent) 55%, transparent); }
    .tl-card.live:hover { transform: translateY(-4px); }
    .tl-card.live:hover::before { opacity: 1; transform: translate(12px, 12px); }
    .tl-card.live:hover::after { opacity: 1; transform: translate(-12px, -12px); }
    .tl-card.featured { grid-column: span 2; }
    .tl-card.concept { background: transparent; box-shadow: inset 0 0 0 1px var(--color-line-strong); min-height: 0; }
    .tl-card.concept::before, .tl-card.concept::after { display: none; }
    .tl-card h3 { margin: 0; font-size: 21px; letter-spacing: -0.02em; }
    .tl-card p { margin: 0; color: var(--color-text-muted); font-size: 15px; line-height: 1.55; }
    .tl-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .tl-icon { display: inline-flex; color: var(--color-go); }
    .tl-icon svg { width: 34px; height: 34px; stroke-width: 1.6; filter: drop-shadow(0 0 10px color-mix(in srgb, var(--color-go) 45%, transparent)); }
    .concept .tl-icon { color: var(--color-no); }
    .concept .tl-icon svg { filter: drop-shadow(0 0 10px color-mix(in srgb, var(--color-no) 50%, transparent)); }
    .tl-badges { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
    .tl-badge { padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; }
    .tl-badge.live { background: color-mix(in srgb, var(--color-go) 12%, transparent); color: var(--color-go); }
    .tl-badge.ai { background: linear-gradient(90deg, var(--color-no), rgb(255 95 168)); color: rgb(20 8 31); }
    .tl-badge.soon { background: color-mix(in srgb, var(--color-maybe) 12%, transparent); color: var(--color-maybe); }
    .tl-open { display: inline-flex; align-items: center; gap: 6px; margin-top: auto; padding-top: 6px; color: var(--color-go); font-size: 14px; font-weight: 700; }
    .tl-open svg { width: 16px; height: 16px; transition: transform 0.2s; }
    .tl-card:hover .tl-open svg { transform: translateX(4px); }
    @media (max-width: 980px) { .tl-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 640px) {
      .tl-grid { grid-template-columns: minmax(0, 1fr); }
      .tl-card.featured { grid-column: auto; }
      .tl-hero { padding: 40px 16px 34px; border-radius: 24px; }
      .tl-card { min-height: 0; padding: 24px 22px; }
    }
    @media (prefers-reduced-motion: reduce) { .tl-card, .tl-card::before, .tl-card::after, .tl-open svg { transition: none; } .tl-card.live:hover { transform: none; } }
  `,
})
export class OrganizerToolsPage {
  readonly organizer = input.required<OrganizerData>();
  protected readonly texts = organizerPanelTexts();
  protected readonly lab: Tool[] = ([] as Icon[]).map((id) => ({ id, ai: false, link: null }));

  /** Fiecare unealtă se deschide pe primul eveniment potrivit; fără unul, optimizatorul și raportul nu apar. */
  protected readonly live = computed<Tool[]>(() => {
    const events = this.organizer().events;
    const program = events.find((event) => !event.ended && event.hasProgram);
    const ended = [...events].reverse().find((event) => event.ended);
    // Publicul se calculează pe cea mai nouă ciornă cu artiști sau, fără una, pe primul eveniment care urmează.
    const lineup = this.organizer().drafts.find((draft) => draft.sets > 0)?.id ?? events.find((event) => !event.ended)?.slug;
    return [
      { id: 'builder', ai: true, link: ['/organizator/constructor'] },
      ...(program ? [{ id: 'program', ai: true, link: ['/organizator/program', program.slug] } satisfies Tool] : []),
      ...(ended ? [{ id: 'report', ai: true, link: ['/organizator/raport', ended.slug] } satisfies Tool] : []),
      ...(lineup ? [{ id: 'audience', ai: false, link: ['/organizator/public', lineup] } satisfies Tool] : []),
      { id: 'map', ai: false, link: ['/organizator/constructor'] },
      { id: 'tickets', ai: false, link: ['/organizator/constructor'] },
      { id: 'publish', ai: false, link: ['/organizator'] },
      { id: 'sales', ai: false, link: ['/organizator/vanzari'] },
    ];
  });
  protected readonly aiCount = computed(() => this.live().filter((tool) => tool.ai).length);

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.texts().panel.tools} · Yey or Ney`));
  }
}
