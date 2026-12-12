import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { type Params, Router } from '@angular/router';
import { LucideSearch } from '@lucide/angular';
import { I18n } from '../core/i18n';

/** Formular GET obișnuit: funcționează și înainte ca JavaScript-ul să pornească. */
@Component({
  selector: 'app-search-box',
  imports: [LucideSearch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().search;
    <form #form id="cautare" role="search" action="/evenimente" method="get" (submit)="search($event, form)">
      <input type="search" name="q" maxlength="80" enterkeyhint="search" autocomplete="off"
        [value]="query()" [attr.aria-label]="t.label" [placeholder]="t.placeholder" />
      <button type="submit" [attr.aria-label]="t.submit"><svg lucideSearch [size]="20" aria-hidden="true"></svg> <span>{{ t.submit }}</span></button>
    </form>
  `,
  styles: `
    :host { display: block; }
    form { display: flex; background: var(--color-surface-raised); border: 1px solid var(--color-line); border-radius: var(--radius-pill); }
    form:focus-within { border-color: var(--color-go); box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-go) 15%, transparent); }
    input { flex: 1; min-width: 0; min-height: 3.25rem; padding: 0 var(--space-3) 0 20px; background: transparent; border: 0; outline: 0; font-size: 1rem; }
    input::placeholder { color: var(--color-text-muted); opacity: 1; }
    button {
      display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2); margin: -1px; padding-inline: 20px 24px;
      background: var(--color-go); color: var(--color-on-neon); border: 0; border-radius: var(--radius-pill); font-weight: 700;
    }
    button:hover { filter: brightness(1.08); }
    button:focus-visible { outline-color: var(--color-text); }
    @media (max-width: 720px) {
      button { width: 3.375rem; padding: 0; }
      span { display: none; }
    }
  `,
})
export class SearchBox {
  readonly query = input('');
  protected readonly i18n = inject(I18n);
  private readonly router = inject(Router);

  /** Câmpurile goale și bifele scoase devin null, ca să dispară din URL. */
  protected search(event: Event, form: HTMLFormElement) {
    event.preventDefault();
    const data = new FormData(form);
    const queryParams: Params = {};
    for (const { name } of Array.from(form.elements) as HTMLInputElement[]) {
      if (name) queryParams[name] = String(data.get(name) ?? '').trim() || null;
    }
    void this.router.navigate(['/evenimente'], { queryParams, queryParamsHandling: 'merge' });
  }
}
