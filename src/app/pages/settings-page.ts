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
import { LucideArrowLeft } from '@lucide/angular';
import { type Observable, firstValueFrom, from } from 'rxjs';
import { type AccountData, type LinkedService, type Locale, SERVICE_NAMES } from '@/domain/api';
import { countTakeoutPlays } from '@/domain/taste';
import { CITIES } from '@/domain/types';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { BrandLogo } from '../ui/brand-logo';
import { MusicConnect } from '../ui/music-connect';

const SERVICES: LinkedService[] = ['google', 'spotify'];
const TOGGLES = ['isPublic', 'showArtists', 'showEvents'] as const;

type Changes = Partial<Pick<AccountData, 'name' | 'city' | (typeof TOGGLES)[number]>>;

@Component({
  selector: 'app-settings-page',
  imports: [BrandLogo, LucideArrowLeft, MusicConnect, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './settings-page.css',
  templateUrl: './settings-page.html',
})
export class SettingsPage {
  readonly account = input.required<AccountData>();
  /** Motivul eșecului, pus în URL de server după conectarea unui serviciu. */
  readonly eroare = input<string>();

  protected readonly i18n = inject(I18n);
  protected readonly session = inject(Session);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  protected readonly cities = CITIES;
  protected readonly toggles = TOGGLES;
  protected readonly names = SERVICE_NAMES;
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly status = computed(
    () => this.message() || (this.i18n.t().account.errors[this.eroare() ?? ''] ?? ''),
  );
  protected readonly artistNames = computed(() =>
    this.account().artists.map((artist) => artist.name).join(', '),
  );
  protected readonly services = computed(() =>
    SERVICES.filter(
      (id) =>
        this.account().links.includes(id) ||
        this.session.current().signInOptions.includes(id),
    ),
  );

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.i18n.t().settings.title} · Yey or Ney`));
  }

  protected change(changes: Changes) {
    return this.run(() => this.http.patch('/api/account', changes), this.i18n.t().account.saved);
  }

  protected toggle(option: (typeof TOGGLES)[number], value: boolean) {
    return this.change({ [option]: value });
  }

  protected unlink(service: LinkedService) {
    return this.run(() => this.http.delete(`/api/account/links/${service}`));
  }

  protected removePhoto() {
    return this.run(() => this.http.delete('/api/account/photo'));
  }

  protected setLocale(locale: Locale) {
    return this.run(() => from(this.session.update({ locale })));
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
      await this.router.navigateByUrl('/setari', { onSameUrlNavigation: 'reload' });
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
