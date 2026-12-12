import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '../core/i18n';

/** Invitația la chestionar, pentru cine are cont, dar nu ne-a spus încă ce îi place. */
@Component({
  selector: 'app-taste-prompt',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'panel' },
  template: `
    @let t = i18n.t().forYou;
    {{ t.noTaste }} <a class="button primary" [routerLink]="[]" [queryParams]="{ gusturi: 1 }" queryParamsHandling="merge">{{ t.takeQuiz }}</a>
  `,
  styles: `:host { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3); }`,
})
export class TastePrompt {
  protected readonly i18n = inject(I18n);
}
