/**
 * Entry point of the bundle (dist/ha-dash.js): registers the <ha-dash-card> custom element that
 * Home Assistant puts on the dashboard, and mounts the React app inside its shadow DOM.
 */
import { createRoot, type Root } from 'react-dom/client';
import { App } from './App';
import { PhoneApp } from './phone/PhoneApp';
import { HassContext, type Hass } from './hass';
import { ConfigContext, resolveConfig, type DashConfig } from './config';
import css from './styles.css?inline';
import './editor/element';
import interWoff2 from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2';

const TAG = 'ha-dash-card';
const VERSION = '0.4.14';

/** @font-face must live in the document, not the shadow root. Added once. */
function ensureFont() {
  if (document.getElementById('ha-dash-font')) return;
  const style = document.createElement('style');
  style.id = 'ha-dash-font';
  style.textContent = `@font-face{font-family:'Inter Variable';font-style:normal;font-display:swap;font-weight:100 900;src:url(${interWoff2}) format('woff2');}`;
  document.head.appendChild(style);
}

/**
 * Lovelace custom card. Use it as the only card of a panel-mode view:
 *   type: custom:ha-dash-card
 * Home Assistant sets `hass` on every state change; React re-renders from it.
 * No tokens or secrets live in this bundle — all data comes through the
 * logged-in user's own connection (`hass`).
 */
export class HaDashCard extends HTMLElement {
  private root?: Root;
  private _hass?: Hass;
  private _config: DashConfig = resolveConfig(undefined);
  private mount?: HTMLDivElement;
  private fitRaf = 0;
  private fitTimer?: ReturnType<typeof setInterval>;
  /** Phone layout chosen (card setting `layout`, or "auto" by screen width). */
  private phone = false;
  private touching = false;
  private settleUntil = 0;
  private settleTimer?: ReturnType<typeof setTimeout>;
  private readonly onTouchStart = () => {
    this.touching = true;
    // Safety net in case the end of the touch is never reported (the native refresh may swallow it)
    clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(() => {
      this.touching = false;
      this.onResize();
    }, 4000);
  };
  private readonly onTouchEnd = (e: TouchEvent) => {
    if (e.touches.length) return;
    this.touching = false;
    this.settleUntil = Date.now() + 700;
    clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(this.onResize, 750);
  };
  private readonly onResize = () => {
    cancelAnimationFrame(this.fitRaf);
    this.fitRaf = requestAnimationFrame(() => this.fit());
  };

  /**
   * Fill exactly the visible screen below wherever the card starts (HA header or not).
   * A panel view doesn't give its card a fixed height, so "100%" would grow with the content.
   */
  private fit() {
    if (!this.mount) return;
    // Pull-to-refresh / rubber-band scrolling drags the page down while a finger is on the screen:
    // measuring then would shrink or grow the card mid-gesture. Wait until the touch has ended and
    // the bounce has settled (re-checked from touchend).
    if (this.touching || Date.now() < this.settleUntil) return;
    // Page-relative top: an overscrolled page (negative scrollY) must not move the card's measured top
    const top = Math.max(0, this.getBoundingClientRect().top + Math.min(0, window.scrollY));
    // Layout viewport, not visualViewport: the visual one shrinks with any pinch-zoom (and briefly when
    // the app returns to the foreground), which left the card shorter than the screen.
    const vh = document.documentElement.clientHeight || window.innerHeight;
    const phone = this.isPhone();
    const h = `${Math.max(phone ? 400 : 600, Math.floor(vh - top))}px`;
    if (this.mount.style.height !== h) this.mount.style.height = h;
    if (phone !== this.phone) {
      this.phone = phone;
      this.render();
    }
  }

  /** `layout: auto` → phone layout when the screen is narrower than 700 px (any phone in portrait). */
  private isPhone() {
    const layout = this._config.layout;
    if (layout !== 'auto') return layout === 'phone';
    return (this.getBoundingClientRect().width || window.innerWidth) < 700;
  }

  set hass(hass: Hass) {
    this._hass = hass;
    this.render();
  }

  setConfig(config: Partial<DashConfig>) {
    this._config = resolveConfig(config);
    this.phone = this.isPhone();
    this.render();
  }

  /** "Edit card" in HA opens the settings form (src/editor) instead of the YAML. */
  static getConfigElement() {
    return document.createElement('ha-dash-card-editor');
  }

  static getStubConfig() {
    return {};
  }

  getCardSize() {
    return 12;
  }

  connectedCallback() {
    ensureFont();
    if (!this.root) {
      const shadow = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = css;
      const mount = document.createElement('div');
      shadow.append(style, mount);
      this.mount = mount;
      this.root = createRoot(mount);
    }
    window.addEventListener('resize', this.onResize);
    window.visualViewport?.addEventListener('resize', this.onResize);
    // Waking up / returning to the app: measure again right away
    document.addEventListener('visibilitychange', this.onResize);
    window.addEventListener('pageshow', this.onResize);
    window.addEventListener('focus', this.onResize);
    window.addEventListener('touchstart', this.onTouchStart, { passive: true, capture: true });
    window.addEventListener('touchend', this.onTouchEnd, { passive: true, capture: true });
    window.addEventListener('touchcancel', this.onTouchEnd, { passive: true, capture: true });
    this.onResize();
    // The card's top moves without a window resize when Kiosk Mode hides the header, so re-check now and then
    clearInterval(this.fitTimer);
    this.fitTimer = setInterval(this.onResize, 1000);
    this.render();
  }

  disconnectedCallback() {
    clearInterval(this.fitTimer);
    clearTimeout(this.settleTimer);
    document.removeEventListener('visibilitychange', this.onResize);
    window.removeEventListener('pageshow', this.onResize);
    window.removeEventListener('focus', this.onResize);
    window.removeEventListener('touchstart', this.onTouchStart, { capture: true });
    window.removeEventListener('touchend', this.onTouchEnd, { capture: true });
    window.removeEventListener('touchcancel', this.onTouchEnd, { capture: true });
    window.removeEventListener('resize', this.onResize);
    window.visualViewport?.removeEventListener('resize', this.onResize);
    this.root?.unmount();
    this.root = undefined;
    this.shadowRoot?.replaceChildren();
  }

  private render() {
    if (!this.root || !this._hass) return;
    this.root.render(
      <HassContext.Provider value={this._hass}>
        <ConfigContext.Provider value={this._config}>
          {this.phone ? <PhoneApp /> : <App />}
        </ConfigContext.Provider>
      </HassContext.Provider>,
    );
  }
}

if (!customElements.get(TAG)) {
  customElements.define(TAG, HaDashCard);
  (window as any).customCards = (window as any).customCards || [];
  (window as any).customCards.push({ type: TAG, name: 'HA Dash', description: 'Wall tablet and phone dashboard' });
  console.info(`%c HA-DASH %c ${VERSION} `, 'background:#5BD69A;color:#111', 'background:#222;color:#fff');
}
