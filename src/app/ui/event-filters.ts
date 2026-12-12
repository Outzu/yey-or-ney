import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { EventSearchData } from '@/domain/api';
import type { EventFilter } from '@/domain/event-filter';
import { I18n } from '../core/i18n';
import { searchTexts } from '../core/search-texts';

/** Câmpurile aparțin formularului din app-search-box (id „cautare”), deci se trimit împreună cu textul căutat. */
@Component({
  selector: 'app-event-filters',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let f = filter();
    <nav class="chips" [attr.aria-label]="t().when">
      @for (chip of chips(); track chip.value) {
        <a [routerLink]="[]" [queryParams]="{ cand: chip.value, dela: null, panala: null }" queryParamsHandling="merge"
          [attr.aria-current]="active() === chip.value ? 'true' : null">{{ chip.label }}</a>
      }
    </nav>
    <div class="row">
      <input form="cautare" type="hidden" name="cand" [value]="f.cand ?? ''" />
      <label><span>{{ t().from }}</span><input form="cautare" type="date" name="dela" [value]="f.dela ?? ''" /></label>
      <label><span>{{ t().to }}</span><input form="cautare" type="date" name="panala" [value]="f.panala ?? ''" /></label>
      <label><span>{{ t().genre }}</span>
        <select form="cautare" name="gen">
          <option value="" [selected]="!f.gen">{{ t().anyGenre }}</option>
          @for (genre of genres(); track genre.id) { <option [value]="genre.id" [selected]="f.gen === genre.id">{{ genre.name }}</option> }
        </select>
      </label>
      <label><span>{{ t().city }}</span>
        <select form="cautare" name="oras">
          <option value="" [selected]="!f.oras">{{ t().anyCity }}</option>
          @for (city of options().cities; track city) { <option [value]="city" [selected]="f.oras === city">{{ city }}</option> }
        </select>
      </label>
      <label class="check"><input form="cautare" type="checkbox" name="trecute" value="1" [checked]="past()" /> {{ t().past }}</label>
      <button form="cautare" class="button">{{ t().apply }}</button>
    </div>
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
    .chips { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .chips a {
      flex: none; padding: 6px 13px; border: 1px solid var(--color-line-strong); border-radius: var(--radius-pill);
      color: var(--color-text-muted); font-size: 0.8125rem; font-weight: 600; text-decoration: none; white-space: nowrap;
    }
    .chips a:hover { background: var(--color-surface-raised); }
    .chips a[aria-current] { background: var(--color-no); border-color: var(--color-no); color: var(--color-on-light); }
    .row { display: flex; flex-wrap: wrap; align-items: end; gap: 10px 14px; }
    label { display: grid; gap: var(--space-1); min-width: 0; color: var(--color-text-muted); font-size: var(--text-xs); }
    [type="date"], select {
      width: 100%; min-height: 2.5rem; padding: 8px 10px; color: var(--color-text); font-size: var(--text-sm);
      background: var(--color-surface); border: 1px solid var(--color-line-strong); border-radius: 10px; color-scheme: dark;
    }
    .check { display: flex; align-items: center; gap: var(--space-2); min-height: 2.5rem; color: var(--color-text); font-size: var(--text-sm); }
    .check input { width: 17px; height: 17px; accent-color: var(--color-no); }
    .button { min-height: 2.5rem; }
    @media (max-width: 720px) {
      .chips { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; }
      .row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .check, .button { grid-column: 1 / -1; }
    }
  `,
})
export class EventFilters {
  readonly filter = input.required<EventFilter>();
  readonly past = input(false);
  readonly options = input.required<EventSearchData>();
  protected readonly t = searchTexts();
  private readonly i18n = inject(I18n);

  protected readonly chips = computed(() => {
    const t = this.t();
    return [
      { value: null, label: t.any },
      { value: 'weekend', label: t.weekend },
      { value: 'luna', label: t.month },
      { value: '3luni', label: t.quarter },
      { value: 'vara', label: t.summer(this.options().summer) },
    ];
  });
  /** undefined când omul și-a ales singur datele. */
  protected readonly active = computed(() => {
    const { cand, dela, panala } = this.filter();
    return dela || panala ? undefined : cand || null;
  });
  protected readonly genres = computed(() => {
    const names = this.i18n.t().genres;
    return this.options()
      .genres.map((id) => ({ id, name: names[id].charAt(0).toUpperCase() + names[id].slice(1) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });
}
