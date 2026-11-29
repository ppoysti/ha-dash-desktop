import { createRoot, type Root } from 'react-dom/client';
import { App } from './App';
import { HassContext, type Hass } from './hass';
import { ConfigContext, resolveConfig, type DashConfig } from './config';
import css from './styles.css?inline';
import interWoff2 from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2';

const TAG = 'ha-dash-card';
const VERSION = '0.1.1';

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

  set hass(hass: Hass) {
    this._hass = hass;
    this.render();
  }

  setConfig(config: Partial<DashConfig>) {
    this._config = resolveConfig(config);
    this.render();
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
      mount.style.height = '100%';
      shadow.append(style, mount);
      this.root = createRoot(mount);
    }
    this.render();
  }

  disconnectedCallback() {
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
