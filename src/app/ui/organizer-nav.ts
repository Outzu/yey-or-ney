import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { organizerTexts } from '../core/organizer-texts';
import { Session } from '../core/session';

/** Bara de sus a paginilor de organizator: cine e și cele trei locuri de lucru. */
@Component({
  selector: 'app-organizer-nav',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = texts().nav;
    <nav class="orgnav" [attr.aria-label]="t.label">
      <strong>{{ session.current().user?.name }}</strong>
      <div>
        <a routerLink="/organizator" routerLinkActive="on" ariaCurrentWhenActive="page" [routerLinkActiveOptions]="exact">{{ t.panel }}</a>
        <a routerLink="/organizator/vanzari" routerLinkActive="on" ariaCurrentWhenActive="page">{{ t.sales }}</a>
        <a routerLink="/organizator/constructor" routerLinkActive="on" ariaCurrentWhenActive="page">{{ t.builder }}</a>
      </div>
    </nav>
  `,
  styles: `
    :host { display: block; }
    .orgnav {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px;
      padding: 8px 8px 8px 16px; background: var(--color-surface); border: 1px solid var(--color-line); border-radius: 18px;
    }
    strong { font-weight: 800; overflow-wrap: anywhere; }
    div { display: flex; flex-wrap: wrap; gap: 4px; }
    a {
      display: inline-flex; align-items: center; min-height: 40px; padding: 8px 13px; border-radius: 12px;
      color: var(--color-text-soft); font-size: var(--text-sm); font-weight: 700; text-decoration: none;
    }
    a:hover { background: var(--color-surface-raised); color: var(--color-text); }
    a.on { background: var(--color-no); color: rgb(20 8 31); }
    @media print { :host { display: none; } }
  `,
})
export class OrganizerNav {
  protected readonly session = inject(Session);
  protected readonly texts = organizerTexts();
  protected readonly exact = { paths: 'exact', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' } as const;
}
