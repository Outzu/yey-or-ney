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

/** Stilurile sunt globale (prefix yn-map) pentru că Leaflet își creează singur elementele. */
@Component({
  selector: 'app-event-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `<div #map class="yn-map" role="region" [attr.aria-label]="i18n.t().forYou.mapLabel"></div>`,
  styles: `
    .yn-map { height: min(70dvh, 42rem); border: 1px solid var(--color-line); border-radius: var(--radius-md); isolation: isolate; }
    .yn-map.leaflet-container { background: var(--color-surface); font-family: var(--font-body); font-size: var(--text-sm); }
    /* Plăcile OSM sunt luminoase; le întunecăm local, fără alt furnizor de hărți. */
    .yn-map .leaflet-tile-pane { filter: invert(1) hue-rotate(180deg) brightness(0.8) contrast(0.9) saturate(0.35); }
    .yn-map-pin {
      display: grid; place-items: center; border-radius: var(--radius-pill);
      background: var(--verdict); color: var(--color-on-neon); border: 2px solid var(--color-bg);
      font-weight: 700; font-size: var(--text-sm);
    }
    .yn-map .leaflet-popup-content-wrapper, .yn-map .leaflet-popup-tip { background: var(--color-surface-raised); color: var(--color-text); }
    .yn-map-popup { display: grid; gap: var(--space-1); }
    .yn-map .yn-map-popup a { color: var(--color-text); font-weight: 700; font-size: var(--text-md); }
    .yn-map .leaflet-control-attribution { background: var(--color-bg); color: var(--color-text-muted); }
    .yn-map .leaflet-control-attribution a { color: var(--color-text); }
    .yn-map .leaflet-bar a { background: var(--color-surface-raised); color: var(--color-text); border-color: var(--color-line); }
  `,
})
export class EventMap {
  readonly events = input.required<EventCardData[]>();
  protected readonly i18n = inject(I18n);
  private readonly router = inject(Router);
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
      if (!ready) return;
      const { L, markers } = ready;
      markers.clearLayers();
      for (const event of events) {
        const icon = L.divIcon({
          className: 'yn-map-pin',
          html: `${event.score}%`,
          iconSize: [52, 32],
        });
        const marker = L.marker([event.lat, event.lng], {
          icon,
          title: `${event.title}, ${event.score}%`,
          alt: `${event.title}, ${event.score}%`,
          zIndexOffset: event.score * 10,
        })
          .bindPopup(this.popup(event))
          .addTo(markers);
        marker.getElement()?.setAttribute('data-verdict', event.verdict);
      }
    });
  }

  /** Construit cu textContent, ca datele evenimentului să nu poată injecta HTML. */
  private popup(event: EventCardData): HTMLElement {
    const root = document.createElement('div');
    root.className = 'yn-map-popup';
    const link = document.createElement('a');
    link.href = `/evenimente/${event.slug}`;
    link.textContent = event.title;
    link.addEventListener('click', (click) => {
      if (click.ctrlKey || click.metaKey || click.shiftKey) return;
      click.preventDefault();
      void this.router.navigateByUrl(`/evenimente/${event.slug}`);
    });
    const details = [this.i18n.dates(event.startDate, event.endDate), `${event.venue}, ${event.city}`];
    root.append(
      link,
      ...details.map((text) => Object.assign(document.createElement('span'), { textContent: text })),
    );
    return root;
  }
}
