import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import {
  LucideArrowLeft, LucideCalendar, LucideCalendarPlus, LucideExternalLink, LucideMapPin,
  LucideTicket, LucideRadio } from '@lucide/angular';
import type { EventDetailsData, SetRow } from '@/domain/api';
import { feedTexts } from '../core/feed-texts';
import { I18n } from '../core/i18n';
import { liveTexts } from '../core/live-texts';
import { Session } from '../core/session';
import { shopTexts } from '../core/shop-texts';
import { Poster } from '../ui/poster';
import { ScoreOrb } from '../ui/score-orb';
import { SignInPanel } from '../ui/sign-in-panel';
import { SetRowItem } from '../ui/set-row';
import { NotFound } from './not-found';

@Component({
  selector: 'app-event-page',
  imports: [LucideRadio, 
    LucideArrowLeft, LucideCalendar, LucideCalendarPlus, LucideExternalLink, LucideMapPin,
    LucideTicket, NotFound, Poster, RouterLink, ScoreOrb, SetRowItem, SignInPanel,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './event-page.css',
  templateUrl: './event-page.html',
})
export class EventPage {
  protected readonly live = liveTexts();
  readonly event = input.required<EventDetailsData | null>();
  protected readonly i18n = inject(I18n);
  protected readonly session = inject(Session);
  protected readonly feed = feedTexts();
  protected readonly shop = shopTexts();
  /** Motivele celor mai potriviți trei artiști, fără repetiții. */
  protected readonly reasons = computed(() => {
    const event = this.event();
    const matched = event?.artists.slice(0, 3).filter((artist) => artist.reason.kind !== 'none');
    const reasons = matched?.length ? matched.map((artist) => artist.reason) : event ? [event.reason] : [];
    const fit = (event?.fit ?? []).map((note) => this.i18n.fit(note));
    return [...new Set([...reasons.map((reason) => this.i18n.reason(reason)), ...fit])];
  });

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
