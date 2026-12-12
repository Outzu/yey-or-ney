import { ChangeDetectionStrategy, Component, DOCUMENT, effect, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  LucideBell, LucideCalendarDays, LucideChevronRight, LucideCoins, LucideMenu, LucideNewspaper, LucideSettings, LucideSlidersHorizontal, LucideSparkles, LucideUsers, LucideX,
} from '@lucide/angular';
import { I18n } from './core/i18n';
import { Session } from './core/session';
import { Logo } from './ui/logo';
import { SiteFooter } from './ui/site-footer';
import { TasteDialog } from './ui/taste-dialog';
import { UserMenu } from './ui/user-menu';

@Component({
  selector: 'app-root',
  imports: [
    Logo, LucideBell, LucideCalendarDays, LucideChevronRight, LucideCoins, LucideMenu, LucideNewspaper, LucideSettings, LucideSlidersHorizontal, LucideSparkles, LucideUsers, LucideX,
    RouterLink, RouterLinkActive, RouterOutlet, SiteFooter, TasteDialog, UserMenu,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly session = inject(Session);
  protected readonly i18n = inject(I18n);
  /** Aceeași pagină, oricare ar fi filtrele din URL. */
  protected readonly exact = { paths: 'exact', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' } as const;
  private readonly document = inject(DOCUMENT);

  constructor() {
    effect(() => {
      this.document.documentElement.lang = this.i18n.locale();
    });
  }

  // <base href="/"> ar trimite un link #ancoră pe prima pagină, deci mutăm focusul manual.
  protected skip(event: Event) {
    event.preventDefault();
    this.document.getElementById('continut')?.focus();
  }
}
