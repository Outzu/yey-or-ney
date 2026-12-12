import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  LucideArrowRight, LucideAudioLines, LucideCalendarDays, LucideCamera, LucideGlobe, LucideLink,
  LucideLock, LucideMapPin, LucideMusic2, LucideSettings, LucideSparkles, LucideTicket,
} from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import type { ProfileData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { ArtistFace } from './artist-face';

const FEW = 6;
const PHOTO_SIDE = 256;

/** Profilul de fan: același pentru proprietar, care îl poate schimba, și pentru vizitatori. */
@Component({
  selector: 'app-fan-profile',
  imports: [
    ArtistFace, LucideArrowRight, LucideAudioLines, LucideCalendarDays, LucideCamera, LucideGlobe,
    LucideLink, LucideLock, LucideMapPin, LucideMusic2, LucideSettings, LucideSparkles,
    LucideTicket, RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './fan-profile.css',
  templateUrl: './fan-profile.html',
})
export class FanProfile {
  readonly profile = input.required<ProfileData>();

  protected readonly i18n = inject(I18n);
  private readonly session = inject(Session);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  protected readonly few = FEW;
  protected readonly all = signal(false);
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected readonly copied = signal(false);
  protected readonly shown = computed(() => {
    const artists = this.profile().music?.artists ?? [];
    return this.all() ? artists : artists.slice(0, FEW);
  });
  protected readonly link = computed(
    () => `${this.document.location.origin}/u/${this.profile().handle}`,
  );

  protected async copy() {
    await navigator.clipboard.writeText(this.link());
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 2000);
  }

  protected async upload(field: HTMLInputElement) {
    const file = field.files?.[0];
    if (!file) return;
    this.busy.set(true);
    this.failed.set(false);
    try {
      await firstValueFrom(this.http.put('/api/account/photo', await toSquareJpeg(file)));
      await this.session.load();
      await this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
    } catch {
      this.failed.set(true);
    } finally {
      field.value = '';
      this.busy.set(false);
    }
  }
}

/** Decupează centrul și îl micșorează. Redesenarea scoate și metadatele, inclusiv locația. */
async function toSquareJpeg(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PHOTO_SIDE;
  canvas.getContext('2d')!.drawImage(
    image,
    (image.width - side) / 2, (image.height - side) / 2, side, side,
    0, 0, PHOTO_SIDE, PHOTO_SIDE,
  );
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Imaginea nu a putut fi convertită.'))),
      'image/jpeg',
      0.85,
    ),
  );
}
