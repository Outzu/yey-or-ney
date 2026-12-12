import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { EventCardData } from '@/domain/api';
import { I18n } from '../core/i18n';

/** Afișul evenimentului, o fotografie cu titlul scris peste ea sau, fără imagine, un desen generat din slug. */
@Component({
  selector: 'app-poster',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'img',
    '[attr.aria-label]': 'i18n.t().event.poster(event().title)',
    '[style.--main]': 'art().main',
    '[style.--second]': 'art().second',
  },
  template: `
    @if (event().photo; as photo) {
      @if (photo.kind === 'poster') { <img class="blur" [src]="photo.src" alt="" loading="lazy" /> }
      <img [class.whole]="photo.kind === 'poster'" [src]="photo.src" alt="" loading="lazy" />
    } @else {
    <svg viewBox="0 0 320 240" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      @for (beam of art().beams; track $index) {
        <polygon [attr.points]="beam.points" [class.second]="beam.second" />
      }
      <path class="crowd" [attr.d]="art().crowd" />
    </svg>
    }
    @if (event().photo?.kind !== 'poster') {
    <div aria-hidden="true">
      <strong>{{ event().title }}</strong>
      <span class="artists">{{ artists() }}</span>
      <span>{{ i18n.numericDate(event().startDate) }} · {{ event().city }}</span>
    </div>
    }
  `,
  styles: `
    :host {
      display: block; position: relative; overflow: hidden; container-type: inline-size;
      background: linear-gradient(160deg, color-mix(in srgb, var(--main) 55%, black), color-mix(in srgb, var(--second) 22%, black) 75%);
    }
    svg { position: absolute; inset: 0; width: 100%; height: 100%; }
    img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .whole { object-fit: contain; }
    .blur { scale: 1.2; filter: blur(18px) brightness(0.6) saturate(1.2); }
    polygon { fill: var(--main); opacity: 0.35; mix-blend-mode: screen; }
    polygon.second { fill: var(--second); opacity: 0.45; }
    .crowd { fill: var(--color-bg); opacity: 0.75; }
    div {
      position: absolute; inset: auto 0 0; display: grid; gap: 1.5cqi; padding: 12cqi 6cqi 6cqi;
      background: linear-gradient(to top, rgb(0 0 0 / 0.88) 55%, transparent);
      font-family: var(--font-display); font-size: max(0.56rem, 3.4cqi); font-weight: 600; line-height: 1.25; text-transform: uppercase;
    }
    strong { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3; font-weight: 900; font-size: 8.6cqi; line-height: 0.98; letter-spacing: -0.04em; overflow-wrap: anywhere; }
    span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .artists { color: color-mix(in srgb, var(--main) 80%, white); font-weight: 700; }
  `,
})
export class Poster {
  readonly event = input.required<EventCardData>();
  protected readonly i18n = inject(I18n);
  protected readonly artists = computed(() =>
    this.event().topArtists.slice(0, 2).map((artist) => artist.name).join(' · '),
  );

  protected readonly art = computed(() => {
    let hash = 0;
    for (const char of this.event().slug) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
    const main = hash % 4;
    const second = (main + 1 + ((hash >>> 4) % 3)) % 4;
    const wave = (i: number) => Math.sin(i * 2.4 + (hash % 13));
    const heads = Array.from({ length: 21 }, (_, i) => {
      const top = Math.round(150 + wave(i) * 10);
      return `V${top}q8,-13 16,0`;
    });
    return {
      main: `var(--poster-${main + 1})`,
      second: `var(--poster-${second + 1})`,
      beams: Array.from({ length: 6 }, (_, i) => {
        const from = 30 + i * 52;
        const to = Math.round(from + wave(i) * 150);
        return { points: `${from - 2},-5 ${from + 2},-5 ${to + 34},240 ${to - 34},240`, second: i % 2 === hash % 2 };
      }),
      crowd: `M-8,240${heads.join('')}V240Z`,
    };
  });
}
