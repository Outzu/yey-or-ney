import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { I18n } from './i18n';

const HEIGHT = 34;
const COIN = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" style="display:block">
  <circle cx="12" cy="12" r="10.5" fill="#f5b301" stroke="#a86b00" stroke-width="1.5"/>
  <circle cx="12" cy="12" r="6.6" fill="none" stroke="#fff3c4" stroke-width="1.4" opacity=".85"/>
  <path d="M8 7.2c1-.9 2.2-1.4 3.4-1.5" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".9"/>
  <circle cx="9.6" cy="11.2" r="1" fill="#7a4b00"/><circle cx="14.4" cy="11.2" r="1" fill="#7a4b00"/>
  <path d="M9.4 14c1.4 1.6 3.8 1.6 5.2 0" fill="none" stroke="#7a4b00" stroke-width="1.3" stroke-linecap="round"/>
</svg>`;

/**
 * Arată pe loc punctele primite: o monedă care sare lângă butonul apăsat și un anunț pentru
 * cititoarele de ecran. Serverul hotărăște câte puncte s-au dat; aici doar se văd.
 */
@Injectable({ providedIn: 'root' })
export class Coins {
  private readonly document = inject(DOCUMENT);
  private readonly i18n = inject(I18n);

  /** Nu face nimic pentru 0 puncte sau pe server. */
  pop(points: number | undefined, anchor?: Element | null) {
    const view = this.document.defaultView;
    if (!points || points <= 0 || !view) return;
    // O modală deschisă stă peste restul paginii, deci moneda trebuie să fie în ea.
    const host = anchor?.closest('dialog[open]') ?? this.document.body;
    this.announce(points, host);

    // Deasupra butonului; dacă nu e loc (butonul e sus de tot), dedesubt.
    const rect = anchor?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : view.innerWidth / 2;
    const above = rect ? rect.top - HEIGHT - 8 : view.innerHeight / 2;
    const y = rect && above < 8 ? rect.bottom + 8 : above;
    // Poziția stă pe învelitoare, ca animația să poată folosi transform pe monedă.
    const holder = this.document.createElement('span');
    holder.setAttribute('aria-hidden', 'true');
    holder.dataset['coinPop'] = String(points);
    holder.style.cssText =
      `position:fixed;left:${Math.round(Math.min(Math.max(x, 48), view.innerWidth - 48))}px;top:${Math.round(y)}px;` +
      'z-index:1000;pointer-events:none;transform:translateX(-50%);';
    const coin = this.document.createElement('span');
    coin.innerHTML = `${COIN}<b>+${points}</b>`;
    coin.style.cssText =
      `display:inline-flex;align-items:center;gap:6px;height:${HEIGHT}px;padding:0 12px 0 6px;box-sizing:border-box;` +
      'font:800 1rem/1 var(--font-display, system-ui);color:var(--color-on-neon, #111);' +
      'background:var(--color-maybe, #ffd34d);border-radius:999px;box-shadow:0 6px 24px rgb(0 0 0 / .45);white-space:nowrap;';
    holder.append(coin);
    host.append(holder);

    const still = view.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const done = () => holder.remove();
    // Într-o filă din fundal animațiile stau pe loc, deci moneda dispare oricum după un timp.
    view.setTimeout(done, 2200);
    if (typeof coin.animate !== 'function') return;
    const animation = still
      ? coin.animate([{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 1600 })
      : coin.animate(
          [
            { opacity: 0, transform: 'translateY(14px) scale(.4) rotate(-18deg)' },
            { opacity: 1, transform: 'translateY(-6px) scale(1.18) rotate(8deg)', offset: 0.22 },
            { opacity: 1, transform: 'translateY(0) scale(1) rotate(0)', offset: 0.38 },
            { opacity: 1, transform: 'translateY(-10px) scale(1)', offset: 0.75 },
            { opacity: 0, transform: 'translateY(-46px) scale(.9)' },
          ],
          { duration: 1300, easing: 'cubic-bezier(.2,.8,.2,1)' },
        );
    animation.onfinish = done;
    animation.oncancel = done;
  }

  private announce(points: number, host: Element) {
    let live = host.querySelector<HTMLElement>(':scope > [data-coin-live]');
    if (!live) {
      live = this.document.createElement('div');
      live.dataset['coinLive'] = '';
      live.setAttribute('role', 'status');
      live.setAttribute('aria-live', 'polite');
      live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;';
      host.append(live);
    }
    const en = this.i18n.locale() === 'en';
    live.textContent = en
      ? `You earned ${points === 1 ? '1 point' : `${points} points`}.`
      : `Ai primit ${points === 1 ? 'un punct' : `${points} puncte`}.`;
  }
}
