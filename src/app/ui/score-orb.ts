import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import type { Verdict } from '@/domain/matching';
import { I18n } from '../core/i18n';

/**
 * Globul de sticlă care se umple cu lichid până la scor, plus verdictul scris.
 * Fără verdict e globul chimiei: verde cu violet, doar cu procentul.
 */
@Component({
  selector: 'app-score-orb',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-verdict]': 'verdict()', '[style.--pct]': 'score()', '[class.large]': 'large()', '[class.mixed]': '!verdict()' },
  template: `
    <span class="orb" role="img" [attr.aria-label]="i18n.t().event.match(score())">
      <span class="liquid"><i></i><i></i><em></em><em></em><em></em></span>
      <span class="skin back"></span>
      <span class="skin"></span>
      <span class="glass"></span>
      <b></b>
    </span>
    @if (verdict(); as verdict) {
      <span class="label">
        <strong>{{ i18n.t().verdict[verdict] }}</strong>
        <small aria-hidden="true">{{ i18n.t().event.matchLabel }}</small>
      </span>
    }
  `,
  styles: `
    :host { --s: 3.25rem; display: inline-flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; }
    :host(.large) { --s: 5.5rem; }
    :host(.mixed) { --s: 8.25rem; --verdict: var(--color-go); }
    .label { display: grid; line-height: 1.15; }
    strong { color: var(--verdict); font-size: var(--text-sm); font-weight: 800; letter-spacing: 0.02em; text-transform: uppercase; }
    :host(.large) strong { font-size: var(--text-md); }
    small { color: var(--color-text-muted); font-size: var(--text-xs); }

    .orb {
      position: relative; width: var(--s); height: var(--s); border-radius: 50%;
      background:
        radial-gradient(circle at 50% 110%, color-mix(in srgb, var(--verdict) 22%, transparent), transparent 62%),
        radial-gradient(circle at 32% 26%, var(--color-surface-active), var(--color-on-light) 72%);
      box-shadow:
        0 0 calc(var(--s) * 0.42) color-mix(in srgb, var(--verdict) calc(var(--pct) * 0.55%), transparent),
        0 calc(var(--s) * 0.12) calc(var(--s) * 0.26) rgb(0 0 0 / 0.55);
    }
    .liquid, .skin, .glass, b { position: absolute; inset: 0; border-radius: 50%; }
    .liquid { overflow: hidden; }
    i {
      position: absolute; left: -50%; width: 200%; aspect-ratio: 1; border-radius: 40%;
      top: calc(100% - var(--pct) * 1% + 2%); background: color-mix(in srgb, var(--verdict) 45%, transparent);
      animation: spin 7.5s linear infinite reverse, rise 2.1s cubic-bezier(0.3, 0.7, 0.2, 1) both;
    }
    i + i {
      border-radius: 43%; top: calc(100% - var(--pct) * 1% + 5%);
      background: linear-gradient(180deg, color-mix(in srgb, var(--verdict) 92%, white) 0, var(--verdict) 6%, color-mix(in srgb, var(--verdict) 62%, black) 45%);
      box-shadow: 0 0 calc(var(--s) * 0.2) var(--verdict), inset 0 calc(var(--s) * 0.03) calc(var(--s) * 0.08) rgb(255 255 255 / 0.35);
      animation: spin 5s linear infinite, rise 1.9s cubic-bezier(0.3, 0.7, 0.2, 1) both;
    }
    em {
      position: absolute; bottom: 6%; left: 34%; width: 7%; aspect-ratio: 1; border-radius: 50%; opacity: 0;
      background: radial-gradient(circle at 35% 35%, rgb(255 255 255 / 0.95), rgb(255 255 255 / 0.25) 60%, transparent 70%);
      animation: bubble 3.2s ease-in 2s infinite;
    }
    em:nth-of-type(2) { left: 56%; width: 5%; animation-delay: 2.9s; animation-duration: 2.6s; }
    em:nth-of-type(3) { left: 66%; width: 9%; animation-delay: 3.8s; animation-duration: 3.6s; }
    :host(.mixed) .orb {
      box-shadow:
        0 0 calc(var(--s) * 0.4) color-mix(in srgb, var(--color-go) 32%, transparent),
        0 0 calc(var(--s) * 0.55) color-mix(in srgb, var(--color-no) 30%, transparent),
        0 calc(var(--s) * 0.12) calc(var(--s) * 0.26) rgb(0 0 0 / 0.55);
    }
    :host(.mixed) i {
      background: repeating-conic-gradient(from 40deg, #6a1fd6 0deg, #9b4dff 30deg, #0f9d4a 60deg, #6a1fd6 90deg);
      filter: blur(calc(var(--s) * 0.075)) saturate(1.2);
    }
    :host(.mixed) i + i {
      background:
        linear-gradient(rgb(255 255 255 / 0.45), transparent 3.5%),
        repeating-conic-gradient(#1ed760 0deg, #0b8f43 20deg, #7c3aed 42deg, #b46bff 56deg, #1ed760 80deg);
      filter: blur(calc(var(--s) * 0.055)) saturate(1.25); opacity: 0.82;
    }
    .skin {
      opacity: 0.85; mask: radial-gradient(circle, #000 30%, transparent 68%);
      background-image:
        radial-gradient(circle at 22% 30%, rgb(255 255 255 / 0.85) 1.1px, transparent 1.9px),
        radial-gradient(circle at 68% 62%, rgb(255 255 255 / 0.6) 0.9px, transparent 1.6px),
        radial-gradient(circle at 44% 84%, rgb(255 255 255 / 0.7) 1.3px, transparent 2.1px);
      background-size: calc(var(--s) * 0.46) calc(var(--s) * 0.41), calc(var(--s) * 0.62) calc(var(--s) * 0.53), calc(var(--s) * 0.37) calc(var(--s) * 0.71);
    }
    .skin.back { opacity: 0.35; background-size: calc(var(--s) * 0.3) calc(var(--s) * 0.27), calc(var(--s) * 0.41) calc(var(--s) * 0.35), calc(var(--s) * 0.25) calc(var(--s) * 0.47); }
    .glass {
      background:
        radial-gradient(36% 22% at 35% 20%, rgb(255 255 255 / 0.6), transparent 72%),
        radial-gradient(12% 7% at 70% 30%, rgb(255 255 255 / 0.35), transparent 75%),
        radial-gradient(40% 12% at 52% 90%, rgb(255 255 255 / 0.14), transparent 70%),
        radial-gradient(circle at 50% 42%, transparent 52%, rgb(0 0 0 / 0.5) 100%);
      box-shadow:
        inset 0 0 0 1px rgb(255 255 255 / 0.16),
        inset calc(var(--s) * -0.06) calc(var(--s) * -0.09) calc(var(--s) * 0.16) rgb(0 0 0 / 0.45),
        inset calc(var(--s) * 0.05) calc(var(--s) * 0.06) calc(var(--s) * 0.1) rgb(255 255 255 / 0.1);
    }
    b {
      display: grid; place-items: center; font-size: calc(var(--s) * 0.26); font-weight: 800; letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums; text-shadow: 0 1px 2px rgb(0 0 0 / 0.6), 0 0 10px rgb(0 0 0 / 0.35);
      --orb-number: var(--pct); counter-reset: orb var(--orb-number); animation: count 1.9s cubic-bezier(0.3, 0.7, 0.2, 1) both;
    }
    b::before { content: counter(orb) "%"; }
    @keyframes spin { to { rotate: 1turn; } }
    @keyframes rise { from { top: 104%; } }
    @keyframes count { from { --orb-number: 0; } }
    @keyframes bubble { 0% { bottom: 6%; opacity: 0; } 20% { opacity: 0.9; } 100% { bottom: calc(var(--pct) * 1% - 8%); opacity: 0; } }
    @media (max-width: 1000px) {
      :host { flex-direction: row; gap: 10px; text-align: left; }
    }
  `,
})
export class ScoreOrb {
  readonly score = input.required<number>();
  readonly verdict = input<Verdict>();
  readonly large = input(false);
  protected readonly i18n = inject(I18n);
}
