import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCalendarDays, LucideMapPin, LucideMusic } from '@lucide/angular';
import type { EventSearchData } from '@/domain/api';
import type { EventFilter } from '@/domain/event-filter';
import { I18n } from '../core/i18n';
import { searchTexts } from '../core/search-texts';

/** Câmpurile aparțin formularului din app-search-box (id „cautare”), deci se trimit împreună cu textul căutat. */
@Component({
  selector: 'app-event-filters',
  imports: [LucideCalendarDays, LucideMapPin, LucideMusic, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let f = filter();
    <nav class="chips" [attr.aria-label]="t().when">
      @for (chip of chips(); track chip.value) {
        <a [routerLink]="[]" [queryParams]="{ cand: chip.value, dela: null, panala: null }" queryParamsHandling="merge"
          [attr.aria-current]="active() === chip.value ? 'true' : null">{{ chip.label }}</a>
      }
    </nav>
    <div class="row" role="group" [attr.aria-label]="t().filters" (change)="apply($event)">
      <input form="cautare" type="hidden" name="cand" [value]="f.cand ?? ''" />
      <div class="field dates">
        <svg lucideCalendarDays [size]="17" aria-hidden="true"></svg>
        <label><span>{{ t().from }}</span><input form="cautare" type="date" name="dela" [value]="f.dela ?? ''" /></label>
        <i aria-hidden="true"></i>
        <label><span>{{ t().to }}</span><input form="cautare" type="date" name="panala" [value]="f.panala ?? ''" /></label>
      </div>
      <label class="field" [attr.data-on]="f.gen ? '' : null">
        <svg lucideMusic [size]="17" aria-hidden="true"></svg>
        <select form="cautare" name="gen" [attr.aria-label]="t().genre">
          <option value="" [selected]="!f.gen">{{ t().anyGenre }}</option>
          @for (genre of genres(); track genre.id) { <option [value]="genre.id" [selected]="f.gen === genre.id">{{ genre.name }}</option> }
        </select>
      </label>
      <label class="field" [attr.data-on]="f.oras ? '' : null">
        <svg lucideMapPin [size]="17" aria-hidden="true"></svg>
        <select form="cautare" name="oras" [attr.aria-label]="t().city">
          <option value="" [selected]="!f.oras">{{ t().anyCity }}</option>
          @for (city of options().cities; track city) { <option [value]="city" [selected]="f.oras === city">{{ city }}</option> }
        </select>
      </label>
      <label class="switch"><input form="cautare" type="checkbox" name="trecute" value="1" [checked]="past()" /><b aria-hidden="true"></b> {{ t().past }}</label>
      <button form="cautare" class="apply">{{ t().apply }}</button>
    </div>
  `,
  styles: `
    :host {
      display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; padding: 16px;
      background: var(--color-surface); border: 1px solid var(--color-line); border-radius: 20px;
    }
    .chips { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .chips a {
      flex: none; padding: 6px 13px; border: 1px solid var(--color-line-strong); border-radius: var(--radius-pill);
      color: var(--color-text-muted); font-size: 0.8125rem; font-weight: 600; text-decoration: none; white-space: nowrap;
    }
    .chips a:hover { background: var(--color-surface-raised); }
    .chips a[aria-current] { background: var(--color-no); border-color: var(--color-no); color: var(--color-on-light); }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding-top: 14px; border-top: 1px dashed var(--color-line-strong); }
    .field {
      display: flex; align-items: center; gap: var(--space-2); min-width: 0; min-height: 2.75rem; padding-inline: 12px 2px;
      background: var(--color-surface-raised); border: 1px solid var(--color-line); border-radius: var(--radius-pill);
      transition: border-color var(--ease);
    }
    .field:hover { border-color: var(--color-line-strong); }
    .field:focus-within, .field[data-on] { border-color: var(--color-no); }
    .field > svg { flex: none; color: var(--color-text-muted); }
    .field[data-on] > svg { color: var(--color-no); }
    .dates label { display: flex; align-items: center; gap: 6px; min-width: 0; color: var(--color-text-muted); font-size: var(--text-xs); white-space: nowrap; }
    .dates i { width: 1px; height: 1.25rem; background: var(--color-line-strong); }
    [type="date"], select {
      min-width: 0; min-height: 2.5rem; padding: 0 6px; color: var(--color-text); font-size: var(--text-sm); font-weight: 600;
      background: transparent; border: 0; outline: 0; color-scheme: dark;
    }
    select { flex: 1; cursor: pointer; }
    option { background: var(--color-surface); }
    .switch { display: flex; align-items: center; gap: 8px; min-height: 2.75rem; padding-inline: 4px; font-size: var(--text-sm); cursor: pointer; }
    .switch input { position: absolute; opacity: 0; width: 2.5rem; height: 1.5rem; margin: 0; cursor: pointer; }
    .switch b { flex: none; position: relative; width: 2.5rem; height: 1.5rem; background: var(--color-surface-raised); border: 1px solid var(--color-line-strong); border-radius: var(--radius-pill); transition: background var(--ease); }
    .switch b::after { content: ""; position: absolute; top: 2px; left: 2px; width: 1.125rem; height: 1.125rem; background: var(--color-text-muted); border-radius: 50%; transition: translate var(--ease), background var(--ease); }
    .switch input:checked + b { background: var(--color-no); border-color: var(--color-no); }
    .switch input:checked + b::after { translate: 1rem 0; background: var(--color-on-light); }
    .switch input:focus-visible + b { outline: 2px solid var(--color-text); outline-offset: 2px; }
    .apply {
      margin-left: auto; min-height: 2.75rem; padding-inline: 18px; background: transparent; color: var(--color-go);
      border: 1px solid var(--color-go); border-radius: var(--radius-pill); font-weight: 700;
    }
    .apply:hover { background: var(--color-go); color: var(--color-on-neon); }
    @media (max-width: 720px) {
      :host { padding: 14px; }
      .chips { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; }
      .row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .dates, .switch, .apply { grid-column: 1 / -1; }
      .dates { flex-wrap: wrap; padding-block: 4px; border-radius: 18px; }
      .dates i { display: none; }
      .dates label { flex: 1; }
      .apply { margin-left: 0; }
    }
  `,
})
export class EventFilters {
  readonly filter = input.required<EventFilter>();
  readonly past = input(false);
  readonly options = input.required<EventSearchData>();
  protected readonly t = searchTexts();
  private readonly i18n = inject(I18n);

  /** Listele și comutatorul se aplică imediat; datele așteaptă butonul, ca să poți alege ambele capete. */
  protected apply(event: Event) {
    const field = event.target as HTMLInputElement | HTMLSelectElement;
    if (field.type !== 'date') field.form?.requestSubmit();
  }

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
