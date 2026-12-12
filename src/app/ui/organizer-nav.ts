import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LucideCalendarRange, LucideChartColumn, LucideExternalLink, LucideFileChartColumn } from '@lucide/angular';
import { organizerPanelTexts } from '../core/organizer-panel-texts';
import { organizerTexts } from '../core/organizer-texts';
import { Session } from '../core/session';

/** Ce știe pagina despre eveniment; filele apar doar pentru ce există sigur. */
export interface NavEvent {
  slug: string;
  title: string;
  hasProgram?: boolean;
  ended?: boolean;
  sales?: boolean;
}

/**
 * Bara de sus a paginilor de organizator. Cu un eveniment, arată numele lui și paginile lui, cu drumul înapoi la panou;
 * fără, arată cine e organizatorul și cele trei locuri de lucru.
 */
@Component({
  selector: 'app-organizer-nav',
  imports: [LucideCalendarRange, LucideChartColumn, LucideExternalLink, LucideFileChartColumn, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = texts().nav;
    @let p = panel().nav;
    @if (event(); as e) {
      <a class="back" routerLink="/organizator">← {{ p.back }}</a>
      <nav class="orgnav" [attr.aria-label]="e.title">
        <strong>{{ e.title }}</strong>
        <div>
          @if (e.hasProgram && !e.ended) {
            <a [routerLink]="['/organizator/program', e.slug]" routerLinkActive="on" ariaCurrentWhenActive="page"><svg lucideCalendarRange aria-hidden="true"></svg> {{ p.program }}</a>
          }
          @if (e.ended) {
            <a [routerLink]="['/organizator/raport', e.slug]" routerLinkActive="on" ariaCurrentWhenActive="page"><svg lucideFileChartColumn aria-hidden="true"></svg> {{ p.report }}</a>
          }
          @if (e.sales !== false) {
            <a routerLink="/organizator/vanzari" [queryParams]="{ eveniment: e.slug }" routerLinkActive="on" ariaCurrentWhenActive="page"><svg lucideChartColumn aria-hidden="true"></svg> {{ p.sales }}</a>
          }
          <a class="ext" [routerLink]="['/evenimente', e.slug]"><svg lucideExternalLink aria-hidden="true"></svg> {{ p.page }}</a>
        </div>
      </nav>
    } @else {
      <nav class="orgnav" [attr.aria-label]="t.label">
        <strong>{{ session.current().user?.name }}</strong>
        <div>
          <a routerLink="/organizator" routerLinkActive="on" ariaCurrentWhenActive="page" [routerLinkActiveOptions]="exact">{{ t.panel }}</a>
          <a routerLink="/organizator/vanzari" routerLinkActive="on" ariaCurrentWhenActive="page">{{ t.sales }}</a>
          <a routerLink="/organizator/constructor" routerLinkActive="on" ariaCurrentWhenActive="page">{{ t.builder }}</a>
        </div>
      </nav>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; min-width: 0; }
    .back { justify-self: start; color: var(--color-text-muted); font-size: var(--text-sm); text-decoration: none; }
    .back:hover { color: var(--color-text); }
    .orgnav {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 18px; min-width: 0;
      padding: 8px 8px 8px 16px; background: var(--color-surface); border-radius: 18px; box-shadow: 0 0 0 0.6px rgb(255 255 255 / 0.12);
    }
    strong { min-width: 0; max-width: 100%; overflow: hidden; font-weight: 700; letter-spacing: -0.01em; text-overflow: ellipsis; white-space: nowrap; }
    div { display: flex; flex-wrap: wrap; gap: 4px; }
    .orgnav a {
      display: inline-flex; align-items: center; gap: 7px; min-height: 40px; padding: 8px 13px; border-radius: 12px;
      color: var(--color-text-muted); font-size: 14px; font-weight: 600; text-decoration: none; transition: background 0.15s, color 0.15s;
    }
    .orgnav a svg { width: 16px; height: 16px; }
    .orgnav a:hover { background: rgb(255 255 255 / 0.05); color: var(--color-text); }
    .orgnav a.on { background: var(--color-no); color: rgb(20 8 31); }
    .orgnav a.ext { margin-left: 4px; box-shadow: inset 0 0 0 1px var(--color-line-strong); }
    @media (max-width: 640px) {
      .orgnav { padding: 10px; }
      strong { padding-left: 4px; }
      div { flex-wrap: nowrap; width: 100%; overflow-x: auto; scrollbar-width: none; }
      .orgnav a { white-space: nowrap; }
    }
    @media print { :host { display: none; } }
  `,
})
export class OrganizerNav {
  readonly event = input<NavEvent>();
  protected readonly session = inject(Session);
  protected readonly texts = organizerTexts();
  protected readonly panel = organizerPanelTexts();
  protected readonly exact = { paths: 'exact', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' } as const;
}
