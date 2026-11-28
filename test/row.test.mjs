import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { mockHass } from "./fixtures.mjs";

const dom = new JSDOM("<!doctype html><body></body>", { pretendToBeVisual: true, url: "http://localhost/" });
for (const k of ["window", "document", "HTMLElement", "customElements", "CustomEvent", "Event"]) {
  Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true, writable: true });
}
await import("../light-controls-row.js");
const tick = () => new Promise((r) => setTimeout(r, 0));
const make = async (config = { entity: "light.lamp" }, hass = mockHass()) => {
  const el = document.createElement("light-controls-row");
  document.body.appendChild(el);
  el.setConfig(config);
  el.hass = hass;
  await tick();
  return el;
};
const q = (el, s) => el.shadowRoot.querySelector(s);
const qa = (el, s) => [...el.shadowRoot.querySelectorAll(s)];
const slide = (el, k, value) => { const r = q(el, `input[data-k=${k}]`); r.value = String(value); r.dispatchEvent(new dom.window.Event("change")); };

test("registers the element", () => { assert.ok(customElements.get("light-controls-row")); });
test("rejects bad config", () => {
  const el = document.createElement("light-controls-row");
  assert.throws(() => el.setConfig(null));
  assert.throws(() => el.setConfig({}));
  assert.throws(() => el.setConfig({ entity: "switch.x" }));
  assert.throws(() => el.setConfig({ entity: "light.x", expand: "sometimes" }));
  assert.throws(() => el.setConfig({ entity: "light.x", buttons: "no" }));
});
test("shows name, state and toggle", async () => {
  const el = await make();
  assert.equal(q(el, ".name").textContent, "Floor lamp");
  assert.equal(q(el, ".state").textContent, "50%");
  assert.equal(q(el, ".sw").getAttribute("aria-checked"), "true");
  assert.equal(q(el, "ha-icon").getAttribute("icon"), "mdi:lightbulb");
});
test("name and icon overrides", async () => {
  const el = await make({ entity: "light.lamp", name: "Reading", icon: "mdi:lamp" });
  assert.equal(q(el, ".name").textContent, "Reading");
  assert.equal(q(el, "ha-icon").getAttribute("icon"), "mdi:lamp");
});
test("toggle calls turn_off when on and turn_on when off", async () => {
  const h = mockHass();
  const el = await make({ entity: "light.lamp" }, h);
  q(el, ".sw").click();
  assert.deepEqual(h.calls.at(-1), ["light", "turn_off", { entity_id: "light.lamp" }]);
  const el2 = await make({ entity: "light.plain", expand: "always" }, h);
  q(el2, ".sw").click();
  assert.deepEqual(h.calls.at(-1), ["light", "turn_on", { entity_id: "light.plain" }]);
});
test("brightness slider shows percent and calls brightness_pct", async () => {
  const h = mockHass();
  const el = await make({ entity: "light.lamp" }, h);
  const r = q(el, "input[data-k=bri]");
  assert.equal(r.value, "50");
  assert.equal(q(el, "[data-v=bri]").textContent, "50%");
  slide(el, "bri", 80);
  assert.deepEqual(h.calls.at(-1), ["light", "turn_on", { entity_id: "light.lamp", brightness_pct: 80 }]);
});
test("color temperature slider uses the light's kelvin range", async () => {
  const h = mockHass();
  const el = await make({ entity: "light.ct" }, h);
  const r = q(el, "input[data-k=ct]");
  assert.equal(r.min, "2200"); assert.equal(r.max, "5000"); assert.equal(r.value, "4000");
  slide(el, "ct", 3000);
  assert.deepEqual(h.calls.at(-1), ["light", "turn_on", { entity_id: "light.ct", color_temp_kelvin: 3000 }]);
});
test("temperature buttons clamp to range and highlight the active one", async () => {
  const h = mockHass();
  const el = await make({ entity: "light.ct" }, h);
  const btns = qa(el, "button[data-temp]");
  assert.equal(btns.length, 3);
  assert.equal(btns[1].classList.contains("active"), true); // 4000 K neutral
  btns[2].click(); // 6000 clamps to 5000
  assert.equal(h.calls.at(-1)[2].color_temp_kelvin, 5000);
  btns[0].click();
  assert.equal(h.calls.at(-1)[2].color_temp_kelvin, 2700);
});
test("temperature buttons can be hidden", async () => {
  const el = await make({ entity: "light.ct", show_temp_buttons: false });
  assert.equal(qa(el, "button[data-temp]").length, 0);
});
test("dimmer-only light has only a brightness slider", async () => {
  const el = await make({ entity: "light.dimmer" });
  assert.ok(q(el, "input[data-k=bri]"));
  assert.equal(q(el, "input[data-k=ct]"), null);
  assert.equal(qa(el, "button[data-temp]").length, 0);
});
test("on/off-only light has no controls", async () => {
  const el = await make({ entity: "light.plain", expand: "always" });
  assert.equal(q(el, ".ctl"), null);
});
test("color sliders and picker are opt-in, camelCase aliases work", async () => {
  const h = mockHass();
  const el0 = await make({ entity: "light.lamp" }, h);
  assert.equal(q(el0, "input[data-k=hue]"), null);
  assert.equal(q(el0, "input[data-k=pick]"), null);
  const el = await make({ entity: "light.lamp", showColorSliders: true, showColorPicker: true }, h);
  assert.equal(q(el, "input[data-k=hue]").value, "30");
  assert.equal(q(el, "input[data-k=sat]").value, "50");
  assert.equal(q(el, "input[data-k=pick]").value, "#ffc880");
  slide(el, "hue", 200);
  assert.deepEqual(h.calls.at(-1), ["light", "turn_on", { entity_id: "light.lamp", hs_color: [200, 50] }]);
  slide(el, "sat", 70);
  assert.deepEqual(h.calls.at(-1)[2].hs_color, [30, 70]);
  const p = q(el, "input[data-k=pick]"); p.value = "#0000ff"; p.dispatchEvent(new dom.window.Event("change"));
  assert.deepEqual(h.calls.at(-1)[2].rgb_color, [0, 0, 255]);
});
test("custom buttons send their service_data", async () => {
  const h = mockHass();
  const el = await make({ entity: "light.lamp", buttons: [{ name: "Red", service_data: { color_name: "red" } }, { name: "Bad" }, { name: "Dim", service_data: { brightness_pct: 10 } }] }, h);
  const b = qa(el, "button[data-btn]");
  assert.equal(b.length, 2);
  b[0].click();
  assert.deepEqual(h.calls.at(-1), ["light", "turn_on", { entity_id: "light.lamp", color_name: "red" }]);
  b[1].click();
  assert.equal(h.calls.at(-1)[2].brightness_pct, 10);
});
test("effect select is opt-in", async () => {
  const h = mockHass();
  const el0 = await make({ entity: "light.lamp" }, h);
  assert.equal(q(el0, "select"), null);
  const el = await make({ entity: "light.lamp", show_effect: true }, h);
  const s = q(el, "select");
  assert.equal(s.value, "pulse");
  s.value = "rainbow"; s.dispatchEvent(new dom.window.Event("change"));
  assert.deepEqual(h.calls.at(-1), ["light", "turn_on", { entity_id: "light.lamp", effect: "rainbow" }]);
});
test("expand: on hides controls while off, always shows, tap uses the chevron", async () => {
  const h = mockHass();
  const off = await make({ entity: "light.plain" }, h);
  assert.equal(q(off, ".ctl"), null);
  h.states["light.lamp"] = { ...h.states["light.lamp"], state: "off" };
  const el = await make({ entity: "light.lamp" }, h);
  assert.equal(q(el, ".ctl"), null);
  const al = await make({ entity: "light.lamp", expand: "always" }, h);
  assert.ok(q(al, ".ctl"));
  assert.equal(q(al, "input[data-k=bri]").disabled, true);
  const tap = await make({ entity: "light.dimmer", expand: "tap" }, h);
  assert.equal(q(tap, ".ctl"), null);
  q(tap, ".chev").click();
  assert.ok(q(tap, ".ctl"));
  assert.equal(q(tap, ".chev").getAttribute("aria-expanded"), "true");
  q(tap, ".chev").click();
  assert.equal(q(tap, ".ctl"), null);
});
test("state changes update in place without rebuilding the sliders", async () => {
  const h = mockHass();
  const el = await make({ entity: "light.lamp" }, h);
  const slider = q(el, "input[data-k=bri]");
  h.states["light.lamp"] = { ...h.states["light.lamp"], attributes: { ...h.states["light.lamp"].attributes, brightness: 255 } };
  el.hass = { ...h };
  assert.equal(q(el, "input[data-k=bri]"), slider); // same node, focus and drag survive
  assert.equal(slider.value, "100");
  assert.equal(q(el, ".state").textContent, "100%");
});
test("a slider being dragged is not overwritten by state updates", async () => {
  const h = mockHass();
  const el = await make({ entity: "light.lamp" }, h);
  const r = q(el, "input[data-k=bri]");
  r.dispatchEvent(new dom.window.Event("pointerdown"));
  r.value = "20";
  h.states["light.lamp"] = { ...h.states["light.lamp"], attributes: { ...h.states["light.lamp"].attributes, brightness: 255 } };
  el.hass = { ...h };
  assert.equal(r.value, "20");
  r.dispatchEvent(new dom.window.Event("change"));
  el.hass = { ...h };
  assert.equal(r.value, "100");
});
test("pointerup without a change releases the drag lock", async () => {
  const h = mockHass();
  const el = await make({ entity: "light.lamp" }, h);
  const r = q(el, "input[data-k=bri]");
  r.dispatchEvent(new dom.window.Event("pointerdown"));
  r.dispatchEvent(new dom.window.Event("pointerup"));
  await tick();
  h.states["light.lamp"] = { ...h.states["light.lamp"], attributes: { ...h.states["light.lamp"].attributes, brightness: 255 } };
  el.hass = { ...h };
  assert.equal(r.value, "100");
});
test("unavailable light: notice, disabled toggle, no crash", async () => {
  const el = await make({ entity: "light.gone", expand: "always" });
  assert.equal(q(el, ".state").textContent, "Unavailable");
  assert.equal(q(el, ".sw").disabled, true);
  assert.equal(q(el, ".ctl"), null);
});
test("missing entity shows a message", async () => {
  const el = await make({ entity: "light.nope" });
  assert.match(q(el, ".msg").textContent, /Entity not found: light\.nope/);
});
test("escapes names and effect names", async () => {
  const el = await make({ entity: "light.xss" });
  assert.equal(el.shadowRoot.querySelector("img"), null);
  assert.equal(q(el, ".name").textContent, "<img src=x onerror=alert(1)>");
  const h = mockHass();
  h.states["light.lamp"].attributes.effect_list = ['"><b>x</b>'];
  const e2 = await make({ entity: "light.lamp", show_effect: true, buttons: [{ name: "<i>b</i>", service_data: {} }] }, h);
  assert.equal(e2.shadowRoot.querySelector("b"), null);
  assert.equal(e2.shadowRoot.querySelector("i"), null);
});
test("tapping the name opens more-info", async () => {
  const el = await make();
  let got = null;
  el.addEventListener("hass-more-info", (e) => { got = e.detail.entityId; });
  q(el, ".main").click();
  assert.equal(got, "light.lamp");
});
test("icon takes the light's color when on and color-capable", async () => {
  const el = await make();
  assert.match(q(el, ".icon").style.getPropertyValue("--lc-color"), /rgb\(255,200,128\)/);
  const el2 = await make({ entity: "light.dimmer" });
  assert.equal(q(el2, ".icon").style.getPropertyValue("--lc-color"), "");
});
