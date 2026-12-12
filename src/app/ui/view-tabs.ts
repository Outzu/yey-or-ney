import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideList, LucideMap } from '@lucide/angular';
import { searchTexts } from '../core/search-texts';

/** Listă sau hartă. Vederea stă în URL (`vedere=harta`), pe pagina curentă. */
@Component({
  selector: 'app-view-tabs',
  imports: [LucideList, LucideMap, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="tabs quiet" [attr.aria-label]="t().view">
      <a [routerLink]="[]" [queryParams]="{ vedere: null }" queryParamsHandling="merge" [attr.aria-current]="asMap() ? null : 'true'">
        <svg lucideList [size]="16" aria-hidden="true"></svg> <span>{{ t().list }}</span>
      </a>
      <a [routerLink]="[]" [queryParams]="{ vedere: 'harta' }" queryParamsHandling="merge" [attr.aria-current]="asMap() ? 'true' : null">
        <svg lucideMap [size]="16" aria-hidden="true"></svg> <span>{{ t().map }}</span>
      </a>
    </nav>
  `,
  styles: `
    :host { margin-left: auto; }
    @media (max-width: 720px) {
      a { padding-inline: 0.85rem; }
      span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    }
  `,
})
export class ViewTabs {
  readonly asMap = input.required<boolean>();
  protected readonly t = searchTexts();
}
