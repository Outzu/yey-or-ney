import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy, Component, DestroyRef, type ElementRef, ViewEncapsulation,
  afterNextRender, computed, effect, inject, input, linkedSignal, signal, untracked, viewChild,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type * as Leaflet from 'leaflet';
import { firstValueFrom } from 'rxjs';
import type { LiveData, Zone } from '@/domain/live';
import { I18n } from '../core/i18n';
import { liveTexts } from '../core/live-texts';
import { addTiles, esc, loadLeaflet } from '../ui/leaflet';
import { SignInPanel } from '../ui/sign-in-panel';

interface Layers { L: typeof Leaflet; map: Leaflet.Map; site: Leaflet.LayerGroup; heat: Leaflet.LayerGroup; roads: Leaflet.LayerGroup; friends: Leaflet.LayerGroup }

/** Stilurile sunt globale (prefix yn-live) pentru că Leaflet își creează singur elementele. */
@Component({
  selector: 'app-live-page',
  imports: [RouterLink, SignInPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    @let t = texts();
    @let d = live();
    <a class="yn-live-back" [routerLink]="['/evenimente', d.event.slug]">← {{ t.back }}</a>
    <h1>{{ t.title(d.event.title) }}</h1>
    <p class="muted">{{ d.event.venue }}, {{ d.event.city }} · <span class="yn-live-badge">{{ t.demo }}</span></p>

    <div class="yn-live-wrap">
      <div #map class="yn-live" role="region" [attr.aria-label]="t.mapLabel"></div>
      <p class="yn-live-tag"><b>LIVE</b> {{ t.updates(d.every) }}</p>
      <div class="yn-live-views">
        <button type="button" [attr.aria-pressed]="!roads()" (click)="roads.set(false)">{{ t.viewSite }}</button>
        <button type="button" [attr.aria-pressed]="roads()" (click)="roads.set(true)">{{ t.viewRoads }}</button>
      </div>
    </div>

    <dl class="yn-live-kpis" aria-live="off">
      @for (kpi of kpis(); track kpi.key) {
        <div [attr.data-kind]="kpi.key"><dt>{{ kpi.label }}</dt><dd>{{ i18n.count(kpi.people) }}</dd><dd class="muted small">{{ kpi.share }}%</dd></div>
      }
    </dl>
    <p class="muted small">{{ t.arriving(i18n.count(d.arriving)) }}</p>

    <div class="yn-live-cols">
      <section class="panel">
        <h2>{{ t.busiest }}</h2>
        <ol class="yn-live-zones">
          @for (zone of zones(); track zone.name) {
            <li><span>{{ zone.label }}</span><b>{{ i18n.count(zone.people) }}</b><i [style.width.%]="zone.share"></i></li>
          }
        </ol>
        <p class="muted small">{{ d.drawn ? t.outline.drawn : t.outline.ours }}</p>
      </section>
      <section class="panel">
        <h2>{{ t.friends }}</h2>
        @if (d.friends; as friends) {
          <ul class="yn-live-friends">
            @for (friend of friends; track friend.id) {
              <li>
                @if (friend.photo) { <img [src]="friend.photo" alt="" width="36" height="36" /> } @else { <span class="face">{{ friend.name.charAt(0) }}</span> }
                <strong>{{ friend.name }}</strong>
                <span [attr.data-status]="friend.status">{{ t.status[friend.status] }}</span>
              </li>
            }
          </ul>
          <p class="muted small">{{ t.friendsDemo }}</p>
        } @else {
          <app-sign-in-panel>{{ t.friendsSignIn }}</app-sign-in-panel>
        }
      </section>
    </div>
    <ul class="yn-live-legend muted small">
      <li><i class="heat"></i> {{ t.legendHeat }}</li>
      <li><i class="road"></i> {{ t.legendRoad }}</li>
      <li><i class="friend"></i> {{ t.legendFriend }}</li>
    </ul>
    <p class="muted small">{{ t.note }}</p>
  `,
  styles: `
    app-live-page { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-3); }
    .yn-live-back { color: var(--color-text-muted); font-size: var(--text-sm); text-decoration: none; }
    .yn-live-badge { padding: 2px 9px; border: 1px solid var(--color-maybe); border-radius: var(--radius-pill); color: var(--color-maybe); font-size: var(--text-xs); font-weight: 700; text-transform: uppercase; }
    .yn-live-wrap { position: relative; isolation: isolate; }
    .yn-live { height: min(68dvh, 36rem); border: 1px solid var(--color-line); border-radius: 22px; }
    .yn-live.leaflet-container { background: #0e0f1a; font-family: var(--font-body); }
    .yn-live .leaflet-tile-pane { filter: invert(1) grayscale(1) brightness(0.95) contrast(0.95) sepia(0.6) hue-rotate(200deg) saturate(2.2); }
    .yn-live .leaflet-heat-pane { filter: blur(9px); mix-blend-mode: screen; }
    .yn-live .leaflet-control-attribution { background: var(--color-bg); color: var(--color-text-muted); }
    .yn-live .leaflet-control-attribution a { color: var(--color-text); }
    .yn-live-tag, .yn-live-views { position: absolute; top: 12px; z-index: 500; display: flex; align-items: center; gap: 8px; }
    .yn-live-tag { left: 54px; padding: 5px 12px 5px 6px; background: var(--color-overlay); border-radius: var(--radius-pill); font-size: var(--text-xs); }
    .yn-live-tag b { padding: 2px 8px; background: #ff3b6b; border-radius: var(--radius-pill); color: #fff; }
    .yn-live-views { right: 12px; }
    .yn-live-views button { padding: 6px 13px; background: var(--color-overlay); border: 1px solid var(--color-line-strong); border-radius: var(--radius-pill); font-size: var(--text-xs); font-weight: 700; }
    .yn-live-views [aria-pressed="true"] { background: var(--color-no); border-color: var(--color-no); color: var(--color-on-light); }
    .yn-live-zone { width: max-content !important; height: auto !important; padding: 3px 9px; background: var(--color-overlay); border: 1px solid var(--color-line-strong); border-radius: var(--radius-pill); color: var(--color-text); font-size: 0.72rem; font-weight: 700; white-space: nowrap; translate: -50% -50%; }
    .yn-live-zone[data-kind="stage"] { border-color: var(--color-no); }
    .yn-live-road { display: grid; place-items: center; background: var(--color-maybe); border: 2px solid #fff; border-radius: 50%; color: #1a1300; font-size: 0.7rem; font-weight: 800; box-shadow: 0 6px 16px -4px rgb(0 0 0 / 0.7); }
    .yn-live-friend { display: grid; place-items: center; overflow: hidden; background: var(--color-go); border: 3px solid var(--color-go); border-radius: 50%; color: var(--color-on-neon); font-weight: 800; box-shadow: 0 0 0 3px rgb(0 0 0 / 0.5), 0 0 18px var(--color-go); transition: transform 2.8s linear; }
    .yn-live .yn-live-friend img { width: 32px !important; height: 32px !important; max-width: 32px !important; object-fit: cover; border-radius: 50%; }
    .yn-live-kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-3); }
    .yn-live-kpis div { display: grid; gap: 2px; padding: 14px 16px; background: var(--color-surface); border: 1px solid var(--color-line); border-left: 3px solid var(--kpi); border-radius: 16px; }
    .yn-live-kpis [data-kind="here"] { --kpi: var(--color-go); }
    .yn-live-kpis [data-kind="coming"] { --kpi: var(--color-maybe); }
    .yn-live-kpis [data-kind="home"] { --kpi: var(--color-text-muted); }
    .yn-live-kpis dt { color: var(--color-text-muted); font-size: var(--text-xs); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
    .yn-live-kpis dd { margin: 0; font: 800 1.6rem/1.1 var(--font-display); font-variant-numeric: tabular-nums; }
    .yn-live-kpis dd.small { font: inherit; font-size: var(--text-sm); }
    .yn-live-cols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); align-items: start; }
    .yn-live-cols h2 { margin-bottom: var(--space-3); font-size: var(--text-md); }
    .yn-live-zones, .yn-live-friends { display: grid; gap: 10px; margin-bottom: var(--space-3); }
    .yn-live-zones li { position: relative; display: flex; justify-content: space-between; gap: var(--space-3); padding-bottom: 8px; font-size: var(--text-sm); }
    .yn-live-zones b { font-variant-numeric: tabular-nums; }
    .yn-live-zones i { position: absolute; left: 0; bottom: 0; height: 3px; min-width: 2px; background: var(--color-no); border-radius: 2px; transition: width 1s; }
    .yn-live-friends li { display: flex; align-items: center; gap: 10px; font-size: var(--text-sm); }
    .yn-live-friends img, .yn-live-friends .face { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; }
    .yn-live-friends .face { display: grid; place-items: center; background: var(--color-surface-raised); font-weight: 800; }
    .yn-live-friends li > span:last-child { margin-left: auto; padding: 2px 10px; border: 1px solid var(--color-line-strong); border-radius: var(--radius-pill); color: var(--color-text-muted); font-size: var(--text-xs); font-weight: 700; }
    .yn-live-friends [data-status="here"] { border-color: var(--color-go) !important; color: var(--color-go) !important; }
    .yn-live-friends [data-status="coming"] { border-color: var(--color-maybe) !important; color: var(--color-maybe) !important; }
    .yn-live-legend { display: flex; flex-wrap: wrap; gap: 6px 18px; }
    .yn-live-legend li { display: flex; align-items: center; gap: 6px; }
    .yn-live-legend i { width: 12px; height: 12px; border-radius: 50%; }
    .yn-live-legend .heat { background: radial-gradient(#ffd27a, #ff4d8d 55%, #7a3cff); }
    .yn-live-legend .road { background: var(--color-maybe); }
    .yn-live-legend .friend { background: var(--color-go); }
    @media (max-width: 720px) {
      .yn-live { height: 60dvh; }
      .yn-live-cols { grid-template-columns: minmax(0, 1fr); }
      .yn-live-kpis { gap: var(--space-2); }
      .yn-live-kpis div { padding: 10px 12px; }
      .yn-live-kpis dd { font-size: 1.2rem; }
      .yn-live-tag { top: auto; bottom: 26px; left: 12px; }
    }
  `,
})
export class LivePage {
  readonly data = input.required<LiveData>();
  protected readonly live = linkedSignal(() => this.data());
  protected readonly texts = liveTexts();
  protected readonly i18n = inject(I18n);
  /** true când harta arată drumurile, nu incinta. */
  protected readonly roads = signal(false);

  protected readonly kpis = computed(() => {
    const { counts } = this.live();
    const t = this.texts();
    const total = counts.here + counts.coming + counts.home || 1;
    return (['here', 'coming', 'home'] as const).map((key) => ({
      key, label: t[key], people: counts[key], share: Math.round((counts[key] / total) * 100),
    }));
  });
  protected readonly zones = computed(() => {
    const zones = [...this.live().zones].sort((a, b) => b.people - a.people);
    const most = zones[0]?.people || 1;
    return zones.map((zone) => ({ ...zone, label: this.label(zone), share: (zone.people / most) * 100 }));
  });

  private readonly http = inject(HttpClient);
  private readonly element = viewChild.required<ElementRef<HTMLElement>>('map');
  private readonly layers = signal<Layers | null>(null);
  private readonly friendMarkers = new Map<string, Leaflet.Marker>();

  constructor() {
    const title = inject(Title);
    const destroyRef = inject(DestroyRef);
    effect(() => title.setTitle(`${this.texts().title(this.live().event.title)} · Yey or Ney`));

    afterNextRender(async () => {
      const L = await loadLeaflet();
      if (destroyRef.destroyed) return;
      // Rotița derulează pagina, nu harta.
      const map = L.map(this.element().nativeElement, { scrollWheelZoom: false });
      addTiles(L, map);
      map.createPane('heat').style.zIndex = '350';
      const group = () => L.layerGroup().addTo(map);
      this.layers.set({ L, map, site: group(), heat: group(), roads: group(), friends: group() });

      // Pagina ascunsă nu mai cere date.
      const timer = setInterval(() => { if (!document.hidden) void this.refresh(); }, this.live().every * 1000);
      destroyRef.onDestroy(() => { clearInterval(timer); map.remove(); });
    });

    // Conturul și vederea se schimbă rar.
    effect(() => {
      const layers = this.layers();
      const roads = this.roads();
      if (!layers) return;
      const { site, event, travelling } = untracked(() => this.live());
      const points = roads ? [...travelling, event] : site.perimeter.length ? site.perimeter : [event];
      layers.map.fitBounds(layers.L.latLngBounds(points.map(({ lat, lng }) => [lat, lng])).pad(roads ? 0.1 : 0.35), { maxZoom: 17 });
    });

    effect(() => {
      const layers = this.layers();
      if (!layers) return;
      this.draw(layers, this.live());
    });
  }

  private label(zone: Zone): string {
    const kinds = this.texts().kinds;
    return zone.name === zone.kind ? kinds[zone.kind] : zone.name;
  }

  private async refresh() {
    try {
      this.live.set(await firstValueFrom(this.http.get<LiveData>(`/api/events/${this.live().event.slug}/live`)));
    } catch {
      // Rămâne ultima hartă primită; următoarea încercare vine singură.
    }
  }

  private draw({ L, site, heat, roads, friends }: Layers, d: LiveData) {
    site.clearLayers();
    if (d.site.perimeter.length > 2) {
      L.polygon(d.site.perimeter.map(({ lat, lng }) => [lat, lng]), {
        color: '#5cf08a', weight: 2, dashArray: d.drawn ? undefined : '6 6', fillColor: '#5cf08a', fillOpacity: 0.05, interactive: false,
      }).addTo(site);
    }
    for (const zone of d.zones) {
      L.marker([zone.lat, zone.lng], {
        interactive: false, keyboard: false,
        icon: L.divIcon({ className: 'yn-live-zone', html: `${esc(this.label(zone))} · ${esc(this.i18n.count(zone.people))}`, iconSize: [0, 0] }),
      }).addTo(site).getElement()?.setAttribute('data-kind', zone.kind);
    }

    heat.clearLayers();
    const most = Math.max(1, ...d.heat.map((cell) => cell.people));
    for (const cell of d.heat) {
      const level = cell.people / most;
      L.circle([cell.lat, cell.lng], {
        pane: 'heat', radius: 13 + level * 9, stroke: false, interactive: false,
        fillColor: level > 0.66 ? '#ffd27a' : level > 0.33 ? '#ff4d8d' : '#7a3cff', fillOpacity: 0.35 + level * 0.5,
      }).addTo(heat);
    }

    roads.clearLayers();
    for (const group of d.travelling) {
      // Rotunjit: bulele arată cam câți, nu un număr exact.
      const step = group.people < 100 ? 5 : 25;
      const about = Math.max(step, Math.round(group.people / step) * step);
      const size = 34 + Math.min(22, group.people / 60);
      L.marker([group.lat, group.lng], {
        interactive: false, keyboard: false,
        icon: L.divIcon({ className: 'yn-live-road', html: `≈${esc(this.i18n.count(about))}`, iconSize: [size, size] }),
      }).addTo(roads);
    }

    // Prietenii își păstrează marcajul, ca punctul să alunece, nu să sară.
    const seen = new Set<string>();
    for (const friend of d.friends ?? []) {
      seen.add(friend.id);
      const title = `${friend.name}, ${this.texts().status[friend.status]}`;
      const marker = this.friendMarkers.get(friend.id);
      if (marker) {
        marker.setLatLng([friend.lat, friend.lng]);
        marker.getElement()?.setAttribute('title', title);
        continue;
      }
      const html = friend.photo ? `<img src="${esc(friend.photo)}" alt="">` : esc(friend.name.charAt(0));
      this.friendMarkers.set(friend.id, L.marker([friend.lat, friend.lng], {
        title, alt: title, zIndexOffset: 1000,
        icon: L.divIcon({ className: 'yn-live-friend', html, iconSize: [38, 38] }),
      }).bindTooltip(friend.name, { direction: 'top', offset: [0, -18] }).addTo(friends));
    }
    for (const [id, marker] of this.friendMarkers) {
      if (!seen.has(id)) { marker.remove(); this.friendMarkers.delete(id); }
    }
  }
}
