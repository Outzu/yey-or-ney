import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { type Observable, firstValueFrom } from 'rxjs';
import type { AccountData, LinkedService } from '@/domain/api';
import { normalizeCode } from '@/domain/group';
import { countTakeoutPlays } from '@/domain/taste';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { YouTubeConnect } from '../ui/youtube-connect';

const SERVICES: { id: LinkedService; name: string }[] = [
  { id: 'google', name: 'Google' },
  { id: 'spotify', name: 'Spotify' },
];

type Changes = Partial<Pick<AccountData, 'name' | 'isPublic' | 'showArtists' | 'showEvents'>>;

@Component({
  selector: 'app-account-page',
  imports: [RouterLink, YouTubeConnect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './account-page.css',
  templateUrl: './account-page.html',
})
export class AccountPage {
  readonly account = input.required<AccountData | null>();
  /** Motivul eșecului, pus în URL de server după autentificare. */
  readonly eroare = input<string>();
  /** Codul grupului din invitație; după autentificare, utilizatorul revine la ea. */
  readonly cod = input<string>();

  protected readonly i18n = inject(I18n);
  private readonly invite = computed(() => normalizeCode(this.cod() ?? ''));
  protected readonly session = inject(Session);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly status = computed(
    () =>
      this.message() ||
      (this.i18n.t().account.errors[this.eroare() ?? ''] ?? '') ||
      (this.invite() && !this.account() ? this.i18n.t().account.invite : ''),
  );
  protected readonly artistNames = computed(() =>
    this.account()?.artists.map((artist) => artist.name).join(', '),
  );
  protected readonly services = computed(() =>
    SERVICES.filter(
      ({ id }) =>
        this.account()?.links.includes(id) || this.session.current().signInOptions.includes(id),
    ),
  );

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.i18n.t().account.title} · Yey or Ney`));
  }

  protected startUrl(service: LinkedService) {
    const code = this.invite();
    return `/api/auth/${service}/start${code ? `?cod=${code}` : ''}`;
  }

  protected async signInLocally() {
    if (await this.run(() => this.http.post('/api/auth/local', {}))) {
      const code = this.invite();
      await this.router.navigate(['/gusturi'], { queryParams: code ? { cod: code } : {} });
    }
  }

  protected change(changes: Changes) {
    return this.run(() => this.http.patch('/api/account', changes), this.i18n.t().account.saved);
  }

  protected unlink(service: LinkedService) {
    return this.run(() => this.http.delete(`/api/account/links/${service}`));
  }

  protected signOut() {
    return this.run(() => this.http.post('/api/auth/logout', {}));
  }

  protected async deleteAccount(confirm: string) {
    if (await this.run(() => this.http.delete('/api/account', { body: { confirm } }))) {
      await this.router.navigateByUrl('/');
    }
  }

  protected async importTakeout(field: HTMLInputElement) {
    const file = field.files?.[0];
    if (!file) return;
    const t = this.i18n.t().account;
    let counts: Record<string, number>;
    try {
      counts = countTakeoutPlays(JSON.parse(await file.text()));
    } catch {
      this.message.set(t.takeoutBad);
      return;
    } finally {
      field.value = '';
    }
    const result = await this.run(() =>
      this.http.post<{ found: number }>('/api/account/takeout', { counts }),
    );
    if (result) this.message.set(t.takeoutFound(result.value.found));
  }

  /** Trimite schimbarea, apoi reîncarcă sesiunea și pagina. undefined înseamnă eșec. */
  private async run<T>(
    request: () => Observable<T>,
    success = '',
  ): Promise<{ value: T } | undefined> {
    this.busy.set(true);
    this.message.set('');
    try {
      const value = await firstValueFrom(request());
      await this.session.load();
      await this.router.navigateByUrl('/cont', { onSameUrlNavigation: 'reload' });
      this.message.set(success);
      return { value };
    } catch {
      this.message.set(this.i18n.t().account.failed);
      return undefined;
    } finally {
      this.busy.set(false);
    }
  }
}
