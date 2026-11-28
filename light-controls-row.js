/*!
 * Light Controls Row for Home Assistant
 * MIT License. Independent implementation; no code from other cards or rows.
 * An entities-card row for a light: toggle, brightness, color temperature, color sliders, color picker, extra buttons.
 */
const ROW_VERSION = "1.0.0";
// Reserved for a future optional supporter tier. Nothing is gated today.
const PRO_ENABLED = false;

const DEFAULTS = { expand: "on", show_brightness: true, show_color_temp: true, show_temp_buttons: true, show_color_sliders: false, show_color_picker: false, show_effect: false };
// camelCase spellings are accepted too so configs written for older rows keep working.
const ALIASES = { showColorPicker: "show_color_picker", showColorSliders: "show_color_sliders", showBrightness: "show_brightness", showColorTemp: "show_color_temp" };
const COLOR_MODES = ["hs", "xy", "rgb", "rgbw", "rgbww"];
const TEMP_PRESETS = [{ label: "Warm", k: 2700 }, { label: "Neutral", k: 4000 }, { label: "Cool", k: 6000 }];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const isNum = (v) => v !== null && v !== undefined && v !== "" && typeof v !== "boolean" && Number.isFinite(Number(v));
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

const CSS = `
:host{display:block}
.row{display:flex;align-items:center;gap:12px;min-height:40px}
.main{flex:1;min-width:0;display:flex;align-items:center;gap:12px;cursor:pointer;background:none;border:0;padding:0;margin:0;font:inherit;color:inherit;text-align:start}
.main:focus-visible,.sw:focus-visible,.chev:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:2px;border-radius:6px}
.icon{flex:none;width:40px;height:40px;display:flex;align-items:center;justify-content:center;color:var(--state-icon-color,var(--paper-item-icon-color,#44739e))}
.icon.on{color:var(--lc-color,var(--state-light-active-color,var(--state-active-color,#ffc107)))}
.name{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--primary-text-color,#212121)}
.state{flex:none;font-size:.85em;color:var(--secondary-text-color,#727272);margin-inline-end:2px}
.sw{flex:none;position:relative;width:36px;height:14px;border-radius:7px;border:0;padding:0;background:var(--switch-unchecked-track-color,#9e9e9e);opacity:.7;cursor:pointer;transition:background .15s}
.sw::after{content:"";position:absolute;top:-3px;left:-2px;width:20px;height:20px;border-radius:50%;background:var(--switch-unchecked-button-color,#fafafa);box-shadow:0 1px 3px rgba(0,0,0,.4);transition:transform .15s,background .15s}
.sw[aria-checked="true"]{background:var(--switch-checked-track-color,var(--primary-color,#03a9f4));opacity:.9}
.sw[aria-checked="true"]::after{transform:translateX(20px);background:var(--switch-checked-button-color,var(--primary-color,#03a9f4))}
.sw:disabled,.chev:disabled{opacity:.35;cursor:default}
.chev{flex:none;background:none;border:0;color:var(--secondary-text-color,#727272);font-size:1em;cursor:pointer;padding:4px 6px;transition:transform .15s}
.chev[aria-expanded="true"]{transform:rotate(180deg)}
.ctl{padding:0 0 8px 52px;display:flex;flex-direction:column;gap:6px}
.line{display:flex;align-items:center;gap:10px}
.line .lbl{flex:none;width:84px;font-size:.8em;color:var(--secondary-text-color,#727272)}
.line .val{flex:none;width:52px;text-align:end;font-size:.8em;color:var(--secondary-text-color,#727272);font-variant-numeric:tabular-nums}
input[type=range]{flex:1;min-width:0;height:6px;margin:8px 0;-webkit-appearance:none;appearance:none;border-radius:3px;background:var(--lc-track,var(--divider-color,#bdbdbd));outline:none}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;border-radius:50%;background:#fff;border:2px solid var(--primary-color,#03a9f4);box-shadow:0 1px 3px rgba(0,0,0,.35);cursor:pointer}
input[type=range]::-moz-range-thumb{width:14px;height:14px;border-radius:50%;background:#fff;border:2px solid var(--primary-color,#03a9f4);cursor:pointer}
input[type=range]:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:3px}
input[type=range]:disabled{opacity:.4}
input.bri{--lc-track:linear-gradient(90deg,var(--divider-color,#bdbdbd),var(--lc-color,#ffc107))}
input.ct{--lc-track:linear-gradient(90deg,#ffa95a,#fff1e0 50%,#a9cdff)}
input.hue{--lc-track:linear-gradient(90deg,#f00,#ff0 17%,#0f0 33%,#0ff 50%,#00f 67%,#f0f 83%,#f00)}
input.sat{--lc-track:linear-gradient(90deg,#fff,var(--lc-hue,#f00))}
.btns{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
button.b,select,input[type=color]{font:inherit;font-size:.85em;color:var(--primary-text-color,#212121);background:var(--secondary-background-color,#eee);border:1px solid var(--divider-color,#ccc);border-radius:8px;padding:5px 10px;min-height:32px;cursor:pointer}
input[type=color]{padding:1px 3px;width:44px;height:32px}
button.b:hover:not(:disabled){border-color:var(--primary-color,#03a9f4)}
button.b:focus-visible,select:focus-visible,input[type=color]:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:2px}
button.b.active{background:var(--primary-color,#03a9f4);color:#fff;border-color:transparent}
button.b:disabled,select:disabled,input[type=color]:disabled{opacity:.4;cursor:default}
.msg{padding:8px 0;color:var(--error-color,#db4437)}
`;

const hsToRgb = (h, s) => {
  s /= 100;
  const f = (n) => { const k = (n + h / 60) % 6; return 1 - s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [Math.round(f(5) * 255), Math.round(f(3) * 255), Math.round(f(1) * 255)];
};
const toHex = (rgb) => "#" + rgb.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("");
const hexToRgb = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null; };

export class LightControlsRow extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._shape = null;
    this._drag = 0;
    this._open = null;
  }
  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    if (!config.entity || typeof config.entity !== "string" || !config.entity.startsWith("light.")) throw new Error("`entity` must be a light entity (light.*)");
    const c = { ...DEFAULTS };
    for (const [k, v] of Object.entries(config)) c[ALIASES[k] || k] = v;
    if (!["on", "always", "tap"].includes(c.expand)) throw new Error("`expand` must be on, always or tap");
    if (c.buttons !== undefined && !Array.isArray(c.buttons)) throw new Error("`buttons` must be a list");
    this._config = c;
    this._shape = null;
    this._open = null;
    this._render();
  }
  set hass(hass) { this._hass = hass; this._render(); }
  get hass() { return this._hass; }
  getCardSize() { return 1; }

  _buttons() {
    return (this._config.buttons || []).filter((b) => b && typeof b === "object" && b.service_data && typeof b.service_data === "object").slice(0, 12);
  }
  // What the light can do, from its supported_color_modes.
  _caps(st) {
    const modes = Array.isArray(st.attributes.supported_color_modes) ? st.attributes.supported_color_modes : [];
    const bri = modes.some((m) => m !== "onoff");
    const ct = modes.includes("color_temp");
    const col = modes.some((m) => COLOR_MODES.includes(m));
    const fx = Array.isArray(st.attributes.effect_list) && st.attributes.effect_list.length > 0;
    const lo = isNum(st.attributes.min_color_temp_kelvin) ? Number(st.attributes.min_color_temp_kelvin) : 2000;
    const hi = isNum(st.attributes.max_color_temp_kelvin) ? Number(st.attributes.max_color_temp_kelvin) : 6500;
    return { bri, ct, col, fx, lo: Math.min(lo, hi), hi: Math.max(lo, hi) };
  }
  _open_() {
    const c = this._config;
    if (c.expand === "always") return true;
    if (c.expand === "tap") return !!this._open;
    return this._st && this._st.state === "on";
  }
  _view() {
    const c = this._config, st = this._st, cap = this._caps(st);
    const on = st.state === "on", off = st.state === "unavailable";
    const a = st.attributes;
    const briPct = isNum(a.brightness) ? Math.round((Number(a.brightness) / 255) * 100) : (on ? 100 : 0);
    const hs = Array.isArray(a.hs_color) && a.hs_color.length === 2 ? [Number(a.hs_color[0]) || 0, Number(a.hs_color[1]) || 0] : null;
    const kelvin = isNum(a.color_temp_kelvin) ? Number(a.color_temp_kelvin) : null;
    const rgb = Array.isArray(a.rgb_color) && a.rgb_color.length === 3 ? a.rgb_color.map(Number) : (hs ? hsToRgb(hs[0], hs[1]) : null);
    return { on, off, cap, briPct, hs, kelvin, rgb, effect: a.effect ?? null, state: st.state };
  }
  _shapeKey(v) {
    const c = this._config;
    const show = this._open_() && !v.off;
    return JSON.stringify([c, show, v.cap, this._open, this._st.attributes.effect_list || null, v.off]);
  }
  _render() {
    const c = this._config, h = this._hass;
    if (!c || !this.shadowRoot) return;
    if (!h) { this.shadowRoot.innerHTML = ""; this._shape = null; return; }
    const st = h.states[c.entity];
    this._st = st;
    if (!st) { this.shadowRoot.innerHTML = `<style>${CSS}</style><div class="msg">Entity not found: ${esc(c.entity)}</div>`; this._shape = null; return; }
    const v = this._view();
    const key = this._shapeKey(v);
    if (key !== this._shape) { this._shape = key; this._build(v); }
    this._update(v);
  }
  _build(v) {
    const c = this._config, st = this._st, cap = v.cap;
    const show = this._open_() && !v.off;
    const lines = [];
    if (cap.bri && c.show_brightness) lines.push(`<div class="line"><span class="lbl">Brightness</span><input class="bri" type="range" min="1" max="100" step="1" data-k="bri" aria-label="Brightness"><span class="val" data-v="bri"></span></div>`);
    if (cap.ct && c.show_color_temp) lines.push(`<div class="line"><span class="lbl">Temperature</span><input class="ct" type="range" min="${cap.lo}" max="${cap.hi}" step="50" data-k="ct" aria-label="Color temperature"><span class="val" data-v="ct"></span></div>`);
    if (cap.ct && c.show_temp_buttons) lines.push(`<div class="btns">${TEMP_PRESETS.map((p, i) => `<button type="button" class="b" data-temp="${i}">${p.label}</button>`).join("")}</div>`);
    if (cap.col && c.show_color_sliders) {
      lines.push(`<div class="line"><span class="lbl">Hue</span><input class="hue" type="range" min="0" max="360" step="1" data-k="hue" aria-label="Hue"><span class="val" data-v="hue"></span></div>`);
      lines.push(`<div class="line"><span class="lbl">Saturation</span><input class="sat" type="range" min="0" max="100" step="1" data-k="sat" aria-label="Saturation"><span class="val" data-v="sat"></span></div>`);
    }
    const extras = [];
    if (cap.col && c.show_color_picker) extras.push(`<input type="color" data-k="pick" aria-label="Color picker">`);
    if (cap.fx && c.show_effect) extras.push(`<select data-k="fx" aria-label="Effect"><option value="">Effect</option>${st.attributes.effect_list.map((e) => `<option value="${esc(e)}">${esc(e)}</option>`).join("")}</select>`);
    this._buttons().forEach((b, i) => extras.push(`<button type="button" class="b" data-btn="${i}">${esc(b.name ?? "Button")}</button>`));
    if (extras.length) lines.push(`<div class="btns">${extras.join("")}</div>`);
    const chev = c.expand === "tap" ? `<button type="button" class="chev" aria-label="Show controls" aria-expanded="${show ? "true" : "false"}">&#9660;</button>` : "";
    this.shadowRoot.innerHTML = `<style>${CSS}</style>
<div class="row"><button type="button" class="main" aria-label="Show details"><span class="icon"><ha-icon></ha-icon></span><span class="name"></span></button><span class="state"></span>${chev}<button type="button" class="sw" role="switch" aria-label="Toggle light"></button></div>
${show && lines.length ? `<div class="ctl">${lines.join("")}</div>` : ""}`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    $(".main").addEventListener("click", () => this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: c.entity }, bubbles: true, composed: true })));
    $(".sw").addEventListener("click", () => this._call(this._st.state === "on" ? "turn_off" : "turn_on", {}));
    const chevEl = $(".chev");
    if (chevEl) chevEl.addEventListener("click", () => { this._open = !this._open; this._render(); });
    for (const r of this.shadowRoot.querySelectorAll("input[type=range]")) {
      r.addEventListener("pointerdown", () => { this._drag = 1; });
      for (const ev of ["pointerup", "pointercancel", "blur"]) r.addEventListener(ev, () => setTimeout(() => { this._drag = 0; }, 0));
      r.addEventListener("input", () => this._label(r));
      r.addEventListener("change", () => { this._drag = 0; this._commit(r.dataset.k, Number(r.value)); });
    }
    const pick = $("input[data-k=pick]");
    if (pick) pick.addEventListener("change", () => { const rgb = hexToRgb(pick.value); if (rgb) this._call("turn_on", { rgb_color: rgb }); });
    const fx = $("select[data-k=fx]");
    if (fx) fx.addEventListener("change", () => { if (fx.value) this._call("turn_on", { effect: fx.value }); });
    for (const b of this.shadowRoot.querySelectorAll("button[data-temp]")) b.addEventListener("click", () => {
      const k = clamp(TEMP_PRESETS[Number(b.dataset.temp)].k, v.cap.lo, v.cap.hi);
      this._call("turn_on", { color_temp_kelvin: k });
    });
    for (const b of this.shadowRoot.querySelectorAll("button[data-btn]")) b.addEventListener("click", () => {
      const btn = this._buttons()[Number(b.dataset.btn)];
      if (btn) this._call("turn_on", { ...btn.service_data });
    });
  }
  _label(r) {
    const el = this.shadowRoot.querySelector(`[data-v=${r.dataset.k}]`);
    if (!el) return;
    const n = Number(r.value);
    el.textContent = r.dataset.k === "ct" ? `${n} K` : r.dataset.k === "hue" ? `${n}°` : `${n}%`;
  }
  _update(v) {
    const root = this.shadowRoot, c = this._config, st = this._st;
    const $ = (s) => root.querySelector(s);
    const name = c.name !== undefined ? c.name : (st.attributes.friendly_name || c.entity);
    $(".name").textContent = name;
    const icon = $(".icon"), hi = $("ha-icon");
    const ic = c.icon || st.attributes.icon || "mdi:lightbulb" + (v.on ? "" : "-outline");
    if (hi.getAttribute("icon") !== ic) hi.setAttribute("icon", ic);
    icon.classList.toggle("on", v.on);
    if (v.on && v.rgb && v.cap.col) icon.style.setProperty("--lc-color", `rgb(${v.rgb.join(",")})`); else icon.style.removeProperty("--lc-color");
    $(".state").textContent = v.off ? "Unavailable" : v.on && v.cap.bri && isNum(st.attributes.brightness) ? `${v.briPct}%` : "";
    const sw = $(".sw");
    sw.setAttribute("aria-checked", v.on ? "true" : "false");
    sw.disabled = v.off;
    const chev = $(".chev");
    if (chev) chev.disabled = v.off;
    if (this._drag) return; // do not fight a slider that is being dragged
    const set = (k, val) => { const r = $(`input[data-k=${k}]`); if (r) { r.value = String(val); r.disabled = v.off || !v.on; this._label(r); } };
    set("bri", v.briPct || 1);
    if (v.kelvin !== null) set("ct", clamp(v.kelvin, v.cap.lo, v.cap.hi)); else set("ct", Math.round((v.cap.lo + v.cap.hi) / 2));
    const hue = v.hs ? Math.round(v.hs[0]) : 0, sat = v.hs ? Math.round(v.hs[1]) : 0;
    set("hue", hue); set("sat", sat);
    const satR = $("input.sat");
    if (satR) satR.style.setProperty("--lc-hue", `rgb(${hsToRgb(hue, 100).join(",")})`);
    const briR = $("input.bri");
    if (briR) briR.style.setProperty("--lc-color", v.rgb && v.cap.col ? `rgb(${v.rgb.join(",")})` : "#ffc107");
    const pick = $("input[data-k=pick]");
    if (pick) { if (v.rgb) pick.value = toHex(v.rgb); pick.disabled = v.off; }
    const fx = $("select[data-k=fx]");
    if (fx) { fx.value = v.effect && [...fx.options].some((o) => o.value === v.effect) ? v.effect : ""; fx.disabled = v.off; }
    for (const b of root.querySelectorAll("button[data-temp]")) {
      const k = clamp(TEMP_PRESETS[Number(b.dataset.temp)].k, v.cap.lo, v.cap.hi);
      const active = v.kelvin !== null && Math.abs(v.kelvin - k) <= 50;
      b.classList.toggle("active", active); b.setAttribute("aria-pressed", active ? "true" : "false"); b.disabled = v.off || !v.on;
    }
    for (const b of root.querySelectorAll("button[data-btn]")) b.disabled = v.off;
  }
  _commit(k, n) {
    const v = this._view();
    if (k === "bri") this._call("turn_on", { brightness_pct: clamp(Math.round(n), 1, 100) });
    else if (k === "ct") this._call("turn_on", { color_temp_kelvin: Math.round(n) });
    else if (k === "hue") this._call("turn_on", { hs_color: [clamp(n, 0, 360), v.hs ? v.hs[1] : 100] });
    else if (k === "sat") this._call("turn_on", { hs_color: [v.hs ? v.hs[0] : 0, clamp(n, 0, 100)] });
  }
  _call(svc, data) {
    if (!this._hass) return;
    this._hass.callService("light", svc, { entity_id: this._config.entity, ...data });
  }
}

if (typeof customElements !== "undefined") {
  if (!customElements.get("light-controls-row")) customElements.define("light-controls-row", LightControlsRow);
  console.info(`%c LIGHT-CONTROLS-ROW %c v${ROW_VERSION} `, "color:white;background:#03a9f4;font-weight:700", "color:#03a9f4;background:white");
}
