import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Biletul Yey | Ney. Textul pentru cititoarele de ecran stă pe linkul din jur. */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="114 192 1308 606" aria-hidden="true">
      <defs>
        <clipPath id="logo-left"><rect width="762" height="1024" /></clipPath>
        <clipPath id="logo-right"><rect x="762" width="800" height="1024" /></clipPath>
      </defs>
      <path class="yey" clip-path="url(#logo-left)" fill-rule="evenodd" [attr.d]="frame" />
      <path class="ney" clip-path="url(#logo-right)" fill-rule="evenodd" [attr.d]="frame" />
      <rect class="ney" x="751" y="240" width="22" height="510" />
      <text x="512" y="562" textLength="400" lengthAdjust="spacingAndGlyphs">YEY</text>
      <text x="1024" y="562" textLength="400" lengthAdjust="spacingAndGlyphs">NEY</text>
    </svg>
  `,
  styles: `
    :host { display: inline-block; line-height: 0; }
    svg { display: block; height: var(--logo-height, 2.125rem); width: auto; }
    .yey { fill: var(--color-go); }
    .ney { fill: var(--color-no); }
    text { fill: var(--color-text); font-family: var(--font-display); font-weight: 900; font-size: 190px; text-anchor: middle; }
  `,
})
export class Logo {
  protected readonly frame =
    'M230,208H1306A100,100 0 0 0 1406,308V402A95,95 0 0 0 1406,592V682A100,100 0 0 0 1306,782H230A100,100 0 0 0 130,682V592A95,95 0 0 0 130,402V308A100,100 0 0 0 230,208ZM291,250H1245A55,55 0 0 1 1300,305V398A145,145 0 0 0 1300,596V685A55,55 0 0 1 1245,740H291A55,55 0 0 1 236,685V596A145,145 0 0 0 236,398V305A55,55 0 0 1 291,250Z';
}
