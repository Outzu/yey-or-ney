import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy, Component, DOCUMENT, computed, effect, inject, input, signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowLeft, LucideCamera, LucideGlobe, LucideLock, LucideUserPlus, LucideUsers } from '@lucide/angular';
import { type Observable, firstValueFrom, from, switchMap, tap } from 'rxjs';
import type { GroupView } from '@/domain/api';
import { Coins } from '../core/coins';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { toSquareJpeg } from '../core/photo';
import { ArtistFace } from '../ui/artist-face';
import { GroupEventCard } from '../ui/group-event-card';
import { feedTexts } from '../core/feed-texts';
import { GroupFeed } from '../ui/group-feed';
import { PublicGroup } from '../ui/public-group';
import { ScoreOrb } from '../ui/score-orb';
import { NotFound } from './not-found';

@Component({
  selector: 'app-group-page',
  imports: [ArtistFace, GroupEventCard, GroupFeed, LucideArrowLeft, LucideCamera, LucideGlobe, LucideLock, LucideUserPlus, LucideUsers, NotFound, PublicGroup, RouterLink, ScoreOrb],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './group-page.css',
  templateUrl: './group-page.html',
})
export class GroupPage {
  readonly group = input.required<GroupView | null>();

  protected readonly i18n = inject(I18n);
  protected readonly feed = feedTexts();
  protected readonly session = inject(Session);
  private readonly http = inject(HttpClient);
  private readonly coins = inject(Coins);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  protected readonly busy = signal(false);
  protected readonly message = signal('');

  protected readonly inviteLink = computed(() => {
    const code = this.group()?.code;
    return code ? `${this.document.location.origin}/grupuri/intra/${code}` : '';
  });
  /** Singur, fără prieteni demo: scorul grupului e chiar scorul tău. */
  protected readonly alone = computed(() => {
    const group = this.group();
    return !!group && !group.isPublic && !!group.id && !group.demoFriends && group.members.length === 1;
  });

  constructor() {
    const title = inject(Title);
    effect(() => {
      const group = this.group();
      if (group) title.setTitle(`${group.id ? group.name : this.i18n.t().groups.demoName} · Yey or Ney`);
    });
  }

  protected async copy() {
    try {
      await navigator.clipboard.writeText(this.inviteLink());
      this.message.set(this.i18n.t().groups.copied);
    } catch {
      this.message.set(this.i18n.t().groups.failed);
    }
  }

  protected async setDemoFriends(id: string, on: boolean) {
    if (await this.run(() => this.http.put(`/api/groups/${id}/demo`, { on }))) await this.reload();
  }

  protected async upload(id: string, field: HTMLInputElement) {
    const file = field.files?.[0];
    if (!file) return;
    if (await this.run(() => from(toSquareJpeg(file)).pipe(switchMap((jpeg) => this.http.put(`/api/groups/${id}/photo`, jpeg))))) await this.reload();
    field.value = '';
  }

  protected async join(id: string) {
    let earned = 0;
    const joining = () =>
      this.http.post<{ earned?: number }>(`/api/groups/${id}/join`, {}).pipe(tap((result) => (earned = result.earned ?? 0)));
    if (await this.run(joining)) {
      await this.reload();
      this.coins.pop(earned);
    }
  }

  protected async setPublic(id: string, isPublic: boolean) {
    if (isPublic && !confirm(this.i18n.t().groups.publicConfirm)) return;
    if (await this.run(() => this.http.put(`/api/groups/${id}/visibility`, { isPublic }))) await this.reload();
  }

  private reload() {
    return this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
  }

  protected async leave(id: string) {
    if (await this.run(() => this.http.delete(`/api/groups/${id}/members/me`))) {
      await this.router.navigateByUrl('/grupuri');
    }
  }

  protected async remove(id: string) {
    if (!confirm(this.i18n.t().groups.deleteConfirm)) return;
    if (await this.run(() => this.http.delete(`/api/groups/${id}`))) {
      await this.router.navigateByUrl('/grupuri');
    }
  }

  private async run(request: () => Observable<unknown>): Promise<boolean> {
    this.busy.set(true);
    this.message.set('');
    try {
      await firstValueFrom(request());
      return true;
    } catch {
      this.message.set(this.i18n.t().groups.failed);
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
