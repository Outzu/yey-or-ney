import {
  ChangeDetectionStrategy, Component, DestroyRef, type ElementRef, ViewEncapsulation,
  afterNextRender, computed, effect, inject, input, output, signal, untracked, viewChild,
} from '@angular/core';
import type * as Leaflet from 'leaflet';
import { SITE_LIMITS, ZONE_KINDS, cityCenter, type Site, type ZoneKind } from '@/domain/live';
import { liveTexts } from '../core/live-texts';
import { addTiles, esc, loadLeaflet } from './leaflet';

const EMPTY: Site = { perimeter: [], zones: [] };

/** Organizatorul desenează conturul incintei și pune zonele. Stilurile sunt globale, ca la celelalte hărți. */
@Component({
  selector: 'app-site-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    @let t = texts();
    @let s = site() ?? empty;
    <p class="muted small">{{ t.editorLead }}</p>
    <div class="yn-site-tools" role="group" [attr.aria-label]="t.editor">
      <button type="button" [attr.aria-pressed]="mode() === 'perimeter'" (click)="mode.set('perimeter')">{{ t.perimeter }}</button>
      @for (kind of kinds; track kind) {
        <button type="button" [attr.aria-pressed]="mode() === kind" (click)="mode.set(kind)">+ {{ t.kinds[kind] }}</button>
      }
    </div>
    <div #map class="yn-site" role="application" [attr.aria-label]="t.editor"></div>
    @if (!known()) { <p class="muted small">{{ t.unknownCity }}</p> }
    <p class="small" role="status">{{ full() ? t.full : s.perimeter.length || s.zones.length ? t.points(s.perimeter.length) : t.empty }}</p>
    @if (s.zones.length) {
      <ul class="yn-site-zones">
        @for (zone of s.zones; track $index) {
          <li>
            <span class="muted small">{{ t.kinds[zone.kind] }}</span>
            <input class="field" type="text" [attr.aria-label]="t.zoneName" [maxLength]="limits.name" [value]="zone.name" (change)="rename($index, $any($event.target).value)" />
            <button class="set-x" type="button" [attr.aria-label]="t.removeZone(zone.name)" [title]="t.removeZone(zone.name)" (click)="removeZone($index)">×</button>
          </li>
        }
      </ul>
    }
    <div class="yn-site-row">
      <button class="button" type="button" [disabled]="!s.perimeter.length" (click)="undo()">{{ t.undo }}</button>
      <button class="button" type="button" [disabled]="!s.perimeter.length && !s.zones.length" (click)="changed.emit(empty)">{{ t.clear }}</button>
    </div>
  `,
  styles: `
    .set-x { padding: 0 6px; border: 0; background: none; color: var(--color-danger); font-size: 22px; font-weight: 700; line-height: 1; cursor: pointer; }
    .set-x:hover { opacity: 0.75; }
    app-site-editor { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
    .yn-site { height: 22rem; border: 1px solid var(--color-line); border-radius: 16px; isolation: isolate; cursor: crosshair; }
    .yn-site.leaflet-container { background: #0e0f1a; font-family: var(--font-body); cursor: crosshair; }
    .yn-site .leaflet-tile-pane { filter: invert(1) grayscale(1) brightness(0.95) contrast(0.95) sepia(0.6) hue-rotate(200deg) saturate(2.2); }
    .yn-site .leaflet-control-attribution { background: var(--color-bg); color: var(--color-text-muted); }
    .yn-site-tools, .yn-site-row { display: flex; flex-wrap: wrap; gap: 6px; }
    .yn-site-tools button { padding: 5px 12px; background: var(--color-surface-raised); border: 1px solid var(--color-line-strong); border-radius: var(--radius-pill); font-size: var(--text-xs); font-weight: 700; }
    .yn-site-tools [aria-pressed="true"] { background: var(--color-no); border-color: var(--color-no); color: var(--color-on-light); }
    .yn-site-zone { width: max-content !important; height: auto !important; padding: 3px 9px; background: var(--color-overlay); border: 1px solid var(--color-no); border-radius: var(--radius-pill); color: var(--color-text); font-size: 0.72rem; font-weight: 700; white-space: nowrap; translate: -50% -50%; }
    .yn-site-zones { display: grid; gap: 6px; }
    .yn-site-zones li { display: grid; grid-template-columns: 5.5rem minmax(0, 1fr) auto; align-items: center; gap: var(--space-2); }
    .yn-site-zones input { width: 100%; min-width: 0; }
  `,
})
export class SiteEditor {
  readonly site = input<Site>();
  readonly city = input('');
  readonly changed = output<Site>();

  protected readonly texts = liveTexts();
  protected readonly empty = EMPTY;
  protected readonly kinds = ZONE_KINDS;
  protected readonly limits = SITE_LIMITS;
  protected readonly mode = signal<'perimeter' | ZoneKind>('perimeter');
  protected readonly known = computed(() => !this.city().trim() || !!cityCenter(this.city()) || !!this.site()?.perimeter.length);
  protected readonly full = computed(() => {
    const site = this.site() ?? EMPTY;
    return this.mode() === 'perimeter' ? site.perimeter.length >= SITE_LIMITS.perimeter : site.zones.length >= SITE_LIMITS.zones;
  });

  private readonly element = viewChild.required<ElementRef<HTMLElement>>('map');
  private readonly ready = signal<{ L: typeof Leaflet; map: Leaflet.Map; drawn: Leaflet.LayerGroup } | null>(null);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(async () => {
      const L = await loadLeaflet();
      if (destroyRef.destroyed) return;
      const map = L.map(this.element().nativeElement).fitBounds([[43.6, 20.2], [48.3, 29.8]]);
      addTiles(L, map);
      map.on('click', ({ latlng }) => this.add(latlng.lat, latlng.lng));
      // Editorul stă într-o secțiune care poate fi închisă: harta își află mărimea abia când se deschide.
      const resized = new ResizeObserver(() => map.invalidateSize());
      resized.observe(this.element().nativeElement);
      destroyRef.onDestroy(() => { resized.disconnect(); map.remove(); });
      this.ready.set({ L, map, drawn: L.layerGroup().addTo(map) });
    });

    // Harta sare la oraș doar când se schimbă orașul, nu la fiecare punct.
    effect(() => {
      const ready = this.ready();
      const center = cityCenter(this.city());
      if (!ready) return;
      const points = untracked(() => this.site())?.perimeter ?? [];
      if (points.length) ready.map.fitBounds(ready.L.latLngBounds(points.map(({ lat, lng }) => [lat, lng])).pad(0.4), { maxZoom: 18 });
      else if (center) ready.map.setView([center.lat, center.lng], 15);
    });

    effect(() => {
      const ready = this.ready();
      const site = this.site() ?? EMPTY;
      const kinds = this.texts().kinds;
      if (!ready) return;
      const { L, drawn } = ready;
      drawn.clearLayers();
      const outline = site.perimeter.map(({ lat, lng }): [number, number] => [lat, lng]);
      if (outline.length > 2) L.polygon(outline, { color: '#5cf08a', weight: 2, fillOpacity: 0.08, interactive: false }).addTo(drawn);
      else if (outline.length) L.polyline(outline, { color: '#5cf08a', weight: 2, interactive: false }).addTo(drawn);
      for (const point of outline) L.circleMarker(point, { radius: 4, color: '#5cf08a', fillOpacity: 1, interactive: false }).addTo(drawn);
      for (const zone of site.zones) {
        L.marker([zone.lat, zone.lng], {
          interactive: false, keyboard: false,
          icon: L.divIcon({ className: 'yn-site-zone', html: esc(zone.name || kinds[zone.kind]), iconSize: [0, 0] }),
        }).addTo(drawn);
      }
    });
  }

  private add(lat: number, lng: number) {
    if (this.full()) return;
    const site = this.site() ?? EMPTY;
    const mode = this.mode();
    if (mode === 'perimeter') return this.changed.emit({ ...site, perimeter: [...site.perimeter, { lat, lng }] });
    const label = this.texts().kinds[mode];
    const same = site.zones.filter((zone) => zone.kind === mode).length;
    this.changed.emit({ ...site, zones: [...site.zones, { name: same || mode === 'stage' ? `${label} ${same + 1}` : label, kind: mode, lat, lng }] });
  }

  protected undo() {
    const site = this.site() ?? EMPTY;
    this.changed.emit({ ...site, perimeter: site.perimeter.slice(0, -1) });
  }

  protected rename(index: number, name: string) {
    const site = this.site() ?? EMPTY;
    const trimmed = name.trim() || this.texts().kinds[site.zones[index]!.kind];
    this.changed.emit({ ...site, zones: site.zones.map((zone, i) => (i === index ? { ...zone, name: trimmed } : zone)) });
  }

  protected removeZone(index: number) {
    const site = this.site() ?? EMPTY;
    this.changed.emit({ ...site, zones: site.zones.filter((_, i) => i !== index) });
  }
}
