import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import {
  LucideArrowLeft, LucideCalendarDays, LucideCalendarPlus, LucideCheck,
  LucideExternalLink, LucideMapPin, LucideTicket,
} from '@lucide/angular';
import type { EventDetailsData, SetRow } from '@/domain/api';
import { I18n } from '../core/i18n';
import { Poster } from '../ui/poster';
import { ScoreRing } from '../ui/score-ring';
import { SetRowItem } from '../ui/set-row';
import { VerdictBadge } from '../ui/verdict-badge';
import { NotFound } from './not-found';

@Component({
  selector: 'app-event-page',
  imports: [
    LucideArrowLeft, LucideCalendarDays, LucideCalendarPlus, LucideCheck, LucideExternalLink,
    LucideMapPin, LucideTicket, NotFound, Poster, RouterLink, ScoreRing, SetRowItem, VerdictBadge,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './event-page.css',
  templateUrl: './event-page.html',
})
export class EventPage {
  readonly event = input.required<EventDetailsData | null>();
  protected readonly i18n = inject(I18n);

  constructor() {
    const title = inject(Title);
    effect(() => {
      const event = this.event();
      if (event) title.setTitle(`${event.title} · Yey or Ney`);
    });
  }

  protected time(set: SetRow): string {
    return `${this.i18n.time(set.start)}–${this.i18n.time(set.end)}`;
  }
}
