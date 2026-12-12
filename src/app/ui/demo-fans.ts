import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';

/** Vizitatorii aleg cu gusturile cui se calculează scorurile. */
@Component({
  selector: 'app-demo-fans',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().forYou;
    <section class="panel" aria-labelledby="demo">
      <h2 id="demo">{{ t.demoTitle }}</h2>
      <p class="muted">{{ t.demoNote }}</p>
      <div class="fans">
        @for (fan of session.current().fans; track fan.id) {
          <button type="button" [attr.aria-pressed]="fan.id === session.current().fan.id" [disabled]="busy()" (click)="choose(fan.id)">
            <strong>{{ fan.name }}</strong><small>{{ fan.artists.join(', ') }}</small>
          </button>
        }
      </div>
      @if (failed()) { <p role="alert">{{ i18n.t().nav.failed }}</p> }
    </section>
  `,
  styles: `
    .fans { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: var(--space-3); margin-top: var(--space-4); }
    button {
      display: grid; align-content: start; gap: 2px; padding: 12px 14px; text-align: left;
      background: var(--color-surface-raised); border: 1px solid var(--color-line); border-radius: var(--radius-sm);
    }
    button:hover, button[aria-pressed="true"] { border-color: var(--color-go); }
    button[aria-pressed="true"] strong { color: var(--color-go); }
    small { color: var(--color-text-muted); }
  `,
})
export class DemoFans {
  protected readonly i18n = inject(I18n);
  protected readonly session = inject(Session);
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);

  protected async choose(fan: string) {
    this.busy.set(true);
    this.failed.set(false);
    try {
      await this.session.update({ fan });
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
