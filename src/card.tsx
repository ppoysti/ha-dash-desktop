/**
 * Entry point of the bundle (dist/ha-dash.js): registers the <ha-dash-card> custom element that
 * Home Assistant puts on the dashboard, and mounts the React app inside its shadow DOM.
 */
import { createRoot, type Root } from 'react-dom/client';
import { App } from './App';
import { HassContext, type Hass } from './hass';
import { ConfigContext, resolveConfig, type DashConfig } from './config';
import css from './styles.css?inline';
import './editor/element';
import interWoff2 from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2';

const TAG = 'ha-dash-card';
const VERSION = '0.1.9';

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
    const top = Math.max(0, this.getBoundingClientRect().top);
    const vh = window.visualViewport?.height ?? window.innerHeight;
    const h = `${Math.max(600, Math.floor(vh - top))}px`;
    if (this.mount.style.height !== h) this.mount.style.height = h;
  }

  set hass(hass: Hass) {
    this._hass = hass;
    this.render();
  }

  setConfig(config: Partial<DashConfig>) {
    this._config = resolveConfig(config);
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
    this.onResize();
    // The card's top moves without a window resize when Kiosk Mode hides the header, so re-check now and then
    clearInterval(this.fitTimer);
    this.fitTimer = setInterval(this.onResize, 1000);
    this.render();
  }

  disconnectedCallback() {
    clearInterval(this.fitTimer);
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
          <App />
        </ConfigContext.Provider>
      </HassContext.Provider>,
    );
  }
}

if (!customElements.get(TAG)) {
  customElements.define(TAG, HaDashCard);
  (window as any).customCards = (window as any).customCards || [];
  (window as any).customCards.push({ type: TAG, name: 'HA Dash (wall)', description: 'Hallway wall dashboard' });
  console.info(`%c HA-DASH %c ${VERSION} `, 'background:#5BD69A;color:#111', 'background:#222;color:#fff');
}
