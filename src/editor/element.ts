/**
 * <ha-dash-card-editor>: the settings form HA shows under "Edit card" (admins only — the wall's
 * own user can't edit dashboards). It draws HA's own <ha-form>, so the fields are HA's entity,
 * icon and number pickers. Every change is sent back to HA as a new card config
 * ("config-changed"); HA's Save button stores it in the dashboard.
 */
import { resolveConfig, type DashConfig } from '../config';
import type { Hass } from '../hass';
import { buildSchema, fromForm, helperFor, labelFor, toForm } from './form';

/** HA only defines <ha-form> once one of its own editors has been opened; load one if needed. */
async function ensureHaForm() {
  if (customElements.get('ha-form')) return;
  try {
    const helpers = await (window as any).loadCardHelpers?.();
    const card = await helpers?.createCardElement({ type: 'entities', entities: [] });
    await card?.constructor?.getConfigElement?.();
  } catch (e) {
    console.warn('[ha-dash] could not preload ha-form', e);
  }
  await customElements.whenDefined('ha-form');
}

/** The <ha-dash-card-editor> element HA shows under "Edit card": HA's own <ha-form> on our schema. */
export class HaDashCardEditor extends HTMLElement {
  private _hass?: Hass;
  private raw: Record<string, any> = {};
  private resolved: DashConfig = resolveConfig(undefined);
  private form?: HTMLElement & Record<string, any>;
  private schemaKey = '';

  set hass(hass: Hass) {
    this._hass = hass;
    if (this.form) this.form.hass = hass;
  }

  setConfig(config: Record<string, any>) {
    this.raw = { ...config };
    this.resolved = resolveConfig(config as Partial<DashConfig>);
    this.render();
  }

  connectedCallback() {
    ensureHaForm().then(() => this.render());
  }

  private render() {
    if (!customElements.get('ha-form')) return;
    if (!this.form) {
      this.form = document.createElement('ha-form') as HTMLElement & Record<string, any>;
      this.form.computeLabel = (s: { name: string }) => labelFor(s.name);
      this.form.computeHelper = (s: { name: string }) => helperFor(s.name);
      this.form.addEventListener('value-changed', (ev) => this.changed((ev as CustomEvent).detail.value));
      const note = document.createElement('p');
      note.style.cssText = 'margin:0 0 12px;color:var(--secondary-text-color);font-size:14px';
      note.textContent = 'Settings for the wall dashboard. The vacuum floor-plan shapes are only editable in the code editor.';
      this.append(note, this.form);
    }
    this.form.hass = this._hass;
    // HA calls setConfig again after every change; only swap the schema when it really differs
    // (e.g. a person was renamed), so open sections don't fold up while typing.
    const schema = buildSchema(this.resolved);
    const key = JSON.stringify(schema);
    if (key !== this.schemaKey) {
      this.schemaKey = key;
      this.form.schema = schema;
    }
    this.form.data = toForm(this.resolved);
  }

  private changed(data: Record<string, any>) {
    const config = fromForm(data, this.raw, this.resolved);
    this.raw = config;
    this.resolved = resolveConfig(config as Partial<DashConfig>);
    // The reset switch is a one-shot action: redraw so it turns itself off again
    if (data.reset_colours) this.render();
    else if (this.form) this.form.data = data;
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config }, bubbles: true, composed: true }));
  }
}

if (!customElements.get('ha-dash-card-editor')) customElements.define('ha-dash-card-editor', HaDashCardEditor);
