import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { LucideTicket } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import { DEMO_ORGANIZER, MAX_PASSWORD, MIN_PASSWORD } from '@/domain/organizer';
import { organizerTexts } from '../core/organizer-texts';

/** Partea organizatorilor din biletul de autentificare: e-mail și parolă, plus contul demo. */
@Component({
  selector: 'app-organizer-sign-in',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideTicket],
  template: `
    @let t = texts().signIn;
    <h2>{{ t.title }}</h2>
    <button class="demo demofill" type="button" [disabled]="busy()" (click)="enterDemo(email, password)">
      <svg lucideTicket [size]="20" aria-hidden="true"></svg>
      <span><strong>{{ t.demo }}</strong> <code>{{ demo.email }} · {{ demo.password }}</code></span>
    </button>
    <form (submit)="submit($event, email.value, password.value)">
      @if (creating()) {
        <label for="org-name">{{ t.name }}</label>
        <input id="org-name" class="field" type="text" autocomplete="organization" required maxlength="40" [value]="name()" (input)="name.set($any($event.target).value)" />
      }
      <label for="org-email">{{ t.email }}</label>
      <input #email id="org-email" class="field" type="email" autocomplete="username" required maxlength="254" />
      <label for="org-password">{{ creating() ? t.newPassword(min) : t.password }}</label>
      <input
        #password id="org-password" class="field" type="password" required [maxLength]="max" [attr.minlength]="creating() ? min : null"
        [attr.autocomplete]="creating() ? 'new-password' : 'current-password'"
      />
      @if (creating()) { <p class="muted small">{{ t.noReset }}</p> }
      <p class="error" role="alert">{{ error() }}</p>
      <button class="button primary" type="submit" [disabled]="busy()">{{ creating() ? t.create : t.enter }}</button>
    </form>
    <button class="switch" type="button" (click)="creating.set(!creating()); error.set('')">{{ creating() ? t.toEnter : t.toCreate }}</button>
  `,
  styles: `
    :host { display: grid; gap: 14px; margin-top: 10px; padding-top: 22px; border-top: 2px dashed var(--color-perforation); }
    h2 { font-size: var(--text-md); }
    form { display: grid; gap: var(--space-2); }
    label { font-size: var(--text-sm); color: var(--color-text-muted); }
    .field { width: 100%; margin-bottom: var(--space-1); }
    .demo, .demofill {
      display: flex; align-items: center; gap: 12px; padding: 12px 16px; text-align: left; border-radius: 14px;
      background: rgb(46 224 111 / 0.07); border: 1px dashed rgb(46 224 111 / 0.55);
    }
    .demo:hover { border-color: var(--color-go); background: rgb(46 224 111 / 0.12); }
    .demo svg { flex: none; color: var(--color-go); }
    .demo span { display: grid; gap: 2px; min-width: 0; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: var(--color-text-muted); font-size: var(--text-xs); overflow-wrap: anywhere; }
    .error { color: var(--color-danger); font-weight: 600; font-size: var(--text-sm); }
    .error:empty { display: none; }
    .switch { min-height: var(--tap); background: none; border: 0; color: var(--color-text-soft); font-size: var(--text-sm); text-decoration: underline; }
  `,
})
export class OrganizerSignIn {
  readonly signedIn = output<void>();
  protected readonly texts = organizerTexts();
  protected readonly demo = DEMO_ORGANIZER;
  protected readonly min = MIN_PASSWORD;
  protected readonly max = MAX_PASSWORD;
  protected readonly creating = signal(false);
  protected readonly name = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  private readonly http = inject(HttpClient);

  protected enterDemo(email: HTMLInputElement, password: HTMLInputElement) {
    this.creating.set(false);
    email.value = DEMO_ORGANIZER.email;
    password.value = DEMO_ORGANIZER.password;
    return this.send('login', { email: email.value, password: password.value });
  }

  protected submit(event: Event, email: string, password: string) {
    event.preventDefault();
    return this.creating() ? this.send('signup', { name: this.name(), email, password }) : this.send('login', { email, password });
  }

  private async send(action: 'login' | 'signup', body: object) {
    this.busy.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.http.post(`/api/auth/organizer/${action}`, body));
      this.signedIn.emit();
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      this.error.set(this.texts().signIn.errors[status] ?? this.texts().failed);
    } finally {
      this.busy.set(false);
    }
  }
}
