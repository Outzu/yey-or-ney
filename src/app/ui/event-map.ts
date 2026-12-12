import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  ViewEncapsulation,
  afterNextRender,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import type * as Leaflet from 'leaflet';
import type { EventCardData } from '@/domain/api';
import { I18n } from '../core/i18n';
import { Session } from '../core/session';
import { searchTexts } from '../core/search-texts';

/** Stilurile sunt globale (prefix yn-map) pentru că Leaflet își creează singur elementele. */
@Component({
  selector: 'app-event-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `<div #map class="yn-map" role="region" [attr.aria-label]="t().mapLabel"></div>`,
  styles: `
    .yn-map { height: min(75dvh, 42.5rem); border: 1px solid var(--color-line); border-radius: 22px; isolation: isolate; }
    .yn-map.leaflet-container { background: #0e0f1a; font-family: var(--font-body); font-size: var(--text-sm); }
    /* Plăcile OSM sunt luminoase; le colorăm local în bleumarin, fără alt furnizor de hărți. */
    .yn-map .leaflet-tile-pane { filter: invert(1) grayscale(1) brightness(0.95) contrast(0.95) sepia(0.6) hue-rotate(200deg) saturate(2.2); }
    .yn-map-pin {
      display: grid; place-items: center; border-radius: 50%; background: var(--verdict, var(--color-no)); color: var(--color-on-light);
      border: 3px solid #fff; box-shadow: 0 6px 18px -4px rgb(0 0 0 / 0.7); font-weight: 800; font-size: 0.78rem;
    }
    .yn-map-pin:hover, .yn-map-pin:focus-visible { filter: brightness(1.12); z-index: 5000 !important; }
    .yn-map .leaflet-popup-content-wrapper, .yn-map .leaflet-popup-tip { background: var(--color-surface); color: var(--color-text); border: 1px solid var(--color-line-strong); }
    .yn-map .leaflet-popup-content-wrapper { padding: 0; border-radius: 18px; box-shadow: 0 18px 40px -12px rgb(0 0 0 / 0.8); }
    .yn-map .leaflet-popup-content { width: 280px !important; margin: 0; }
    .yn-map .yn-map-popup { display: flex; gap: var(--space-3); padding: 14px; color: var(--color-text); text-decoration: none; line-height: 1.35; }
    .yn-map-popup img { flex: none; width: 64px; height: 84px; object-fit: cover; border-radius: 10px; }
    .yn-map-popup > span { display: grid; flex: 1; gap: 3px; }
    .yn-map-popup b { color: var(--verdict); font-size: var(--text-xs); text-transform: uppercase; }
    .yn-map-popup strong { font-size: var(--text-md); line-height: 1.25; }
    .yn-map-popup small { color: var(--color-text-muted); font-size: var(--text-xs); }
    .yn-map-popup em { margin-top: 4px; font-style: normal; font-weight: 800; }
    .yn-map-popup i { color: var(--color-go); font-style: normal; font-weight: 650; }
    .yn-map .leaflet-control-attribution { background: var(--color-bg); color: var(--color-text-muted); }
    .yn-map .leaflet-control-attribution a { color: var(--color-text); }
  `,
})
export class EventMap {
  readonly events = input.required<EventCardData[]>();
  protected readonly t = searchTexts();
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly session = inject(Session);
  private readonly element = viewChild.required<ElementRef<HTMLElement>>('map');
  private readonly ready = signal<{ L: typeof Leaflet; markers: Leaflet.LayerGroup } | null>(null);

  constructor() {
    const destroyRef = inject(DestroyRef);

    // Leaflet are nevoie de window, deci se încarcă doar în browser.
    afterNextRender(async () => {
      const module = await import('leaflet');
      const L = (module as unknown as { default?: typeof Leaflet }).default ?? module;
      if (destroyRef.destroyed) return;
      const map = L.map(this.element().nativeElement).fitBounds([[43.6, 20.2], [48.3, 29.8]]);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      destroyRef.onDestroy(() => map.remove());
      this.ready.set({ L, markers: L.layerGroup().addTo(map) });
    });

    effect(() => {
      const ready = this.ready();
      const events = this.events();
      const scored = this.session.scored();
      if (!ready) return;
      const { L, markers } = ready;
      markers.clearLayers();
      // Evenimentele din același loc stau în evantai, ca fiecare să se poată apăsa.
      const places = new Map<string, number>();
      for (const event of events) {
        const place = `${event.lat},${event.lng}`;
        const shift = (places.get(place) ?? 0) * 18;
        places.set(place, shift / 18 + 1);
        const icon = L.divIcon({
          className: 'yn-map-pin',
          html: scored ? `${event.score}%` : '',
          iconSize: scored ? [46, 46] : [26, 26],
          iconAnchor: [(scored ? 23 : 13) - shift, scored ? 23 : 13],
          popupAnchor: [shift, -20],
        });
        const marker = L.marker([event.lat, event.lng], {
          icon,
          title: scored ? `${event.title}, ${event.score}%` : event.title,
          alt: scored ? `${event.title}, ${event.score}%` : event.title,
          zIndexOffset: scored ? event.score * 10 : 0,
        })
          .bindPopup(this.popup(event))
          .addTo(markers);
        if (scored) marker.getElement()?.setAttribute('data-verdict', event.verdict);
      }
    });
  }

  /** Construit cu textContent, ca datele evenimentului să nu poată injecta HTML. */
  private popup(event: EventCardData): HTMLElement {
    const link = document.createElement('a');
    link.className = 'yn-map-popup';
    link.href = `/evenimente/${event.slug}`;
    const scored = this.session.scored();
    if (scored) link.dataset['verdict'] = event.verdict;
    link.addEventListener('click', (click) => {
      if (click.ctrlKey || click.metaKey || click.shiftKey) return;
      click.preventDefault();
      void this.router.navigateByUrl(`/evenimente/${event.slug}`);
    });
    if (event.photo) {
      link.append(Object.assign(document.createElement('img'), { src: event.photo.src, alt: '', loading: 'lazy' }));
    }
    const t = this.i18n.t();
    const body = document.createElement('span');
    const lines: [string, string][] = [
      ...(scored ? [['b', `${t.verdict[event.verdict]} · ${event.score}%`] as [string, string]] : []),
      ['strong', event.title],
      ['small', this.i18n.dates(event.startDate, event.endDate)],
      ['small', `${event.venue}, ${event.city}`],
      ['em', event.price ? this.i18n.amount(event.price) : t.event.noPrice],
      ['i', this.t().open],
    ];
    body.append(...lines.map(([tag, textContent]) => Object.assign(document.createElement(tag), { textContent })));
    link.append(body);
    return link;
  }
}
