import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Poza unui artist sau, când nu avem una liberă, inițiala. Mărimea și forma le dă părintele. */
@Component({
  selector: 'app-artist-face',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    @if (artist().photo; as photo) { <img [src]="photo" alt="" width="240" height="240" loading="lazy" /> }
    @else { {{ artist().name.charAt(0) }} }
  `,
  styles: `
    :host {
      display: grid; place-items: center; overflow: hidden; aspect-ratio: 1; font-weight: 800;
      background: linear-gradient(135deg, color-mix(in srgb, var(--color-no) 45%, transparent), color-mix(in srgb, var(--color-go) 35%, transparent));
    }
    img { display: block; width: 100%; height: 100%; object-fit: cover; }
  `,
})
export class ArtistFace {
  readonly artist = input.required<{ name: string; photo: string | null }>();
}
