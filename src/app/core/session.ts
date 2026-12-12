import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Locale, SessionData } from '@/domain/api';

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly data = signal<SessionData>({
    locale: 'ro', fan: { id: '', name: '' }, fans: [], user: null, signInOptions: [],
  });
  readonly current = this.data.asReadonly();
  /** Potrivirea se arată doar celor cu cont care au răspuns la chestionar: fără gusturi, scorul nu înseamnă nimic. */
  readonly scored = computed(() => this.data().user?.hasTaste === true);

  async load(): Promise<void> {
    this.data.set(await firstValueFrom(this.http.get<SessionData>('/api/session')));
  }

  /** Salvează în cookie httpOnly, apoi recalculează scorurile paginii curente. */
  async update(change: { locale: Locale } | { fan: string }): Promise<void> {
    await firstValueFrom(this.http.post('/api/preferences', change));
    await this.load();
    if ('fan' in change) {
      await this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
    }
  }
}
