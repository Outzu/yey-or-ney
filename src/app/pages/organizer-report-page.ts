import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, DOCUMENT, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { LucideCoins, LucideMessageSquareText, LucideSparkles, LucideStar, LucideTicket, LucideUsers } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import type { AiError, EventSummary, FinishedData } from '@/domain/organizer';
import { I18n } from '../core/i18n';
import { organizerTexts } from '../core/organizer-texts';
import { type NavEvent, OrganizerNav } from '../ui/organizer-nav';

/** Cifrele unui eveniment încheiat și, la cerere, rezumatul scris de Gemini din ele și din feed. */
@Component({
  selector: 'app-organizer-report-page',
  imports: [LucideCoins, LucideMessageSquareText, LucideSparkles, LucideStar, LucideTicket, LucideUsers, OrganizerNav],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './organizer.css',
  template: `
    @let t = texts().summary;
    @let e = event();
    <app-organizer-nav [event]="navEvent()" />
    <header class="hero rp-hero">
      <div>
        <p class="kicker">{{ t.title }}</p>
        <h1 class="title">{{ e.title }}</h1>
        <p class="muted">{{ i18n.dates(e.startDate, e.endDate) }} · {{ e.city }}</p>
        @if (e.real) { <p class="notice small">{{ texts().real }}</p> }
      </div>
      <div class="actions">
        <button class="button primary" type="button" [disabled]="busy()" (click)="write()"><svg lucideSparkles [size]="18" aria-hidden="true"></svg> {{ summary() ? t.again : t.run }}</button>
        <button class="button" type="button" (click)="print()">{{ t.print }}</button>
      </div>
    </header>
    <p class="status" role="status">{{ busy() ? t.working : message() }}</p>

    <ul class="kpis rp-kpis">
      <li class="kpi"><svg lucideStar aria-hidden="true"></svg><strong>{{ e.average === null ? '–' : i18n.count(e.average) }}<small> / 5</small></strong><span>{{ t.average }}</span></li>
      <li class="kpi"><svg lucideUsers aria-hidden="true"></svg><strong>{{ e.reviews }}</strong><span>{{ t.reviews }}</span></li>
      <li class="kpi"><svg lucideMessageSquareText aria-hidden="true"></svg><strong>{{ e.posts }}</strong><span>{{ t.posts }}</span></li>
      <li class="kpi"><svg lucideTicket aria-hidden="true"></svg><strong>{{ e.sales ? i18n.count(e.sales.sold) : '–' }}@if (e.sales; as s) { <small> / {{ i18n.count(s.capacity) }}</small> }</strong><span>{{ t.sold }}</span></li>
      <li class="kpi"><svg lucideCoins aria-hidden="true"></svg><strong>{{ e.sales ? i18n.money(e.sales.net) : '–' }}</strong><span>{{ t.net }}</span></li>
    </ul>
    <div class="muted small rp-notes">
      @if (!e.sales) { <p>{{ t.noSales }}</p> }
      @if (e.demo) { <p>{{ t.demo(e.demo) }} @if (e.demo === e.posts) { {{ t.demoReport }} }</p> }
      <p class="screen">{{ t.note }}</p>
    </div>

    @if (summary(); as s) {
      <section class="card rp-ai" aria-live="polite">
        <p class="rp-label"><b>{{ t.ai }}</b> {{ t.aiTitle }}</p>
        <p class="rp-overview">{{ s.overview }}</p>
        <p class="muted small">{{ texts().aiNote }}</p>
      </section>
      <div class="rp-cols">
        @for (part of parts; track part) {
          <section class="card" [attr.data-part]="part">
            <h2>{{ t[part] }}</h2>
            <ul>@for (item of s[part]; track $index) { <li>{{ item }}</li> } @empty { <li class="muted">–</li> }</ul>
          </section>
        }
      </div>
    }

    @if (e.quotes.length) {
      <section class="card">
        <h2>{{ t.quotes }}</h2>
        <ul class="rp-quotes">
          @for (quote of e.quotes; track $index) {
            <li>
              @if (quote.stars; as stars) {
                <span class="stars" role="img" [attr.aria-label]="t.stars(stars)">{{ '★★★★★'.slice(0, stars) }}<i>{{ '★★★★★'.slice(stars) }}</i></span>
              }
              <blockquote>{{ quote.text }}</blockquote>
              <span class="muted small">{{ quote.demo ? t.fanDemo : quote.ticket ? t.withTicket : '' }}</span>
            </li>
          }
        </ul>
      </section>
    }
  `,
  styles: `
    .rp-kpis { grid-template-columns: repeat(5, 1fr); }
    .rp-notes { display: grid; gap: 4px; }
    .rp-ai {
      display: grid; gap: 10px;
      background: linear-gradient(135deg, color-mix(in srgb, var(--color-go) 14%, var(--color-surface)), color-mix(in srgb, var(--color-no) 18%, var(--color-surface)));
      border-color: color-mix(in srgb, var(--color-no) 35%, transparent);
    }
    .rp-label { color: var(--color-text-soft); font-size: var(--text-sm); font-weight: 700; }
    .rp-label b { margin-right: 6px; padding: 2px 8px; background: var(--color-go); border-radius: 8px; color: var(--color-on-neon); font-size: 11px; letter-spacing: 0.08em; }
    .rp-overview { font-size: 1.0625rem; line-height: 1.6; }
    .rp-cols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
    .rp-cols ul { display: grid; gap: 10px; padding-left: 18px; list-style: disc; }
    [data-part='liked'] h2, [data-part='liked'] li::marker { color: var(--color-go); }
    [data-part='improve'] h2, [data-part='improve'] li::marker { color: rgb(255 107 129); }
    [data-part='next'] h2, [data-part='next'] li::marker { color: var(--color-maybe); }
    .rp-quotes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr)); gap: 14px; }
    .rp-quotes li { display: grid; align-content: start; gap: 6px; padding: 14px; background: var(--color-surface-raised); border-radius: 14px; }
    blockquote { margin: 0; overflow-wrap: anywhere; }
    .stars { color: var(--color-maybe); letter-spacing: 2px; }
    .stars i { color: var(--color-line-strong); font-style: normal; }
    @media (max-width: 1000px) { .rp-kpis { grid-template-columns: repeat(3, 1fr); } .rp-cols { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 700px) { .rp-kpis { grid-template-columns: repeat(2, 1fr); } }
    @media print {
      /* Pe hârtie rămâne doar raportul: fără meniul aplicației, butoane și fundal întunecat. */
      ::ng-deep app-root > header, ::ng-deep app-root > dialog, ::ng-deep app-site-footer, ::ng-deep .skip { display: none !important; }
      ::ng-deep html, ::ng-deep body { background: white !important; }
      :host { color: black; }
      .actions, .status, .screen { display: none; }
      .card, .kpi, .rp-quotes li { background: none; border: 1px solid #bbb; break-inside: avoid; }
      .kicker, .muted, .kpi span, .rp-label, .notice { color: #444; }
      .kpi svg { display: none; }
      .rp-cols h2 { color: black !important; }
    }
  `,
})
export class OrganizerReportPage {
  readonly event = input.required<FinishedData>();
  protected readonly navEvent = computed<NavEvent>(() => ({ slug: this.event().slug, title: this.event().title, ended: true, sales: this.event().sales !== null }));
  protected readonly i18n = inject(I18n);
  protected readonly texts = organizerTexts();
  protected readonly parts = ['liked', 'improve', 'next'] as const;
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly summary = linkedSignal<FinishedData, EventSummary | null>({ source: this.event, computation: () => null });
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.texts().summary.title} · Yey or Ney`));
  }

  protected print() {
    this.document.defaultView?.print();
  }

  protected async write() {
    this.busy.set(true);
    this.message.set('');
    try {
      this.summary.set(await firstValueFrom(
        this.http.post<EventSummary>(`/api/organizer/finished/${this.event().slug}/summary`, {}),
      ));
    } catch (error) {
      const t = this.texts();
      const code = error instanceof HttpErrorResponse ? (error.error?.error as AiError | 'no-data' | undefined) : undefined;
      this.message.set(code === 'no-data' ? t.summary.noData : code ? (t.ai[code] ?? t.failed) : t.failed);
    } finally {
      this.busy.set(false);
    }
  }
}
