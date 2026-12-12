import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import {
  LucideArrowLeftRight, LucideBell, LucideCoins, LucideLogOut, LucideSettings, LucideSlidersHorizontal, LucideTicket, LucideUser,
} from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import type { SessionData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { NotificationPanel } from './notification-panel';

/**
 * Clopoțelul și meniul contului. Panourile sunt `popover` native: se închid cu Escape
 * sau la un clic în afară, fără cod în plus.
 */
@Component({
  selector: 'app-user-menu',
  imports: [
    LucideArrowLeftRight, LucideBell, LucideCoins, LucideLogOut, LucideSettings, LucideSlidersHorizontal, LucideTicket,
    LucideUser, NotificationPanel, RouterLink, RouterLinkActive,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './user-menu.css',
  template: `
    @let u = user();
    @let t = i18n.t();
    <button class="round bell" type="button" popovertarget="notificari" [attr.aria-label]="t.nav.notifications(u.unread)">
      <svg lucideBell [size]="20" aria-hidden="true"></svg>
      @if (u.unread > 0) { <span class="unread" aria-hidden="true">{{ u.unread > 9 ? '9+' : u.unread }}</span> }
    </button>
    <div #bell id="notificari" popover class="wide" (toggle)="bellOpen.set($event.newState === 'open')" (click)="closeOnLink($event, bell)">
      @if (bellOpen()) { @defer (on immediate) { <app-notification-panel /> } }
    </div>

    <button class="round avatar" type="button" popovertarget="meniu-cont" [attr.aria-label]="t.nav.account(u.name)">
      @if (u.photo) { <img [src]="u.photo" alt="" /> } @else { <svg lucideUser [size]="20" aria-hidden="true"></svg> }
    </button>
    <div #menu id="meniu-cont" popover (click)="closeOnLink($event, menu)">
      <p class="head"><strong>{{ u.name }}</strong><span>&#64;{{ u.handle }}</span></p>
      <nav [attr.aria-label]="t.nav.account(u.name)">
        <a routerLink="/cont" routerLinkActive="active"><svg lucideUser [size]="18" aria-hidden="true"></svg> {{ t.nav.profile }}</a>
        @if (u.organizer) {
          <a routerLink="/organizator" routerLinkActive="active"><svg lucideSlidersHorizontal [size]="18" aria-hidden="true"></svg> {{ t.nav.organizer }}</a>
        }
        @if (!u.organizer) {
          <a routerLink="/bilete" routerLinkActive="active"><svg lucideTicket [size]="18" aria-hidden="true"></svg> {{ t.tickets.mine }}</a>
          <a routerLink="/puncte" routerLinkActive="active"><svg lucideCoins [size]="18" aria-hidden="true"></svg> {{ t.nav.rewards }}</a>
        }
        <a routerLink="/setari" routerLinkActive="active"><svg lucideSettings [size]="18" aria-hidden="true"></svg> {{ t.settings.title }}</a>
        @if (!u.organizer) {
          <a [routerLink]="[]" [queryParams]="{ gusturi: 1 }" queryParamsHandling="merge">
            <svg lucideArrowLeftRight [size]="18" aria-hidden="true"></svg>
            <span>{{ t.footer.taste }}<small>{{ t.forYou.takeQuiz }}</small></span>
          </a>
        }
      </nav>
      <button class="out" type="button" [disabled]="busy()" (click)="signOut()"><svg lucideLogOut [size]="18" aria-hidden="true"></svg> {{ t.account.signOut }}</button>
      @if (failed()) { <p class="failed" role="alert">{{ t.nav.failed }}</p> }
    </div>
  `,
})
export class UserMenu {
  readonly user = input.required<NonNullable<SessionData['user']>>();
  protected readonly i18n = inject(I18n);
  protected readonly bellOpen = signal(false);
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly session = inject(Session);

  protected closeOnLink(event: Event, panel: HTMLElement) {
    if ((event.target as Element).closest('a')) panel.hidePopover();
  }

  protected async signOut() {
    this.busy.set(true);
    this.failed.set(false);
    try {
      await firstValueFrom(this.http.post('/api/auth/logout', {}));
      // Sesiunea întâi: prima pagină se deschide doar cu cont.
      await this.session.load();
      await this.router.navigateByUrl('/', { onSameUrlNavigation: 'reload' });
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
