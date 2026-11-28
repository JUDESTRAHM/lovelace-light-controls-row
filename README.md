# Light Controls Row

An entity row for lights in Home Assistant's `entities` card: the toggle, plus brightness, color temperature, hue and saturation sliders, a color picker, an effect list and your own quick buttons, right under the row. No dependencies, one JavaScript file.

It reads what the light supports (`supported_color_modes`, the Kelvin range, the effect list) and only shows controls that make sense for that light: a dimmer gets a brightness slider, a tunable white light also gets temperature, a color light can get hue/saturation and a picker. Controls appear while the light is on and disappear when it turns off.

![Light Controls Row in a mocked dashboard](https://raw.githubusercontent.com/JUDESTRAHM/lovelace-light-controls-row/main/screenshot.png)

_Above: rendered from a mocked `hass` object in a test page (see `test/`)._

![Light Controls Row in Home Assistant 2026.11 with the demo lights](https://raw.githubusercontent.com/JUDESTRAHM/lovelace-light-controls-row/main/screenshot-ha.png)

_Above: a real Home Assistant 2026.11 instance with the demo integration lights._

## Install

HACS: open HACS, search for "Light Controls Row" under Frontend, download, reload the browser.

Manual: copy `light-controls-row.js` to `config/www/`, then add a dashboard resource `/local/light-controls-row.js` of type `JavaScript module`.

## Use

This is a row, so it goes inside an `entities` card (YAML):

```yaml
type: entities
title: Lights
entities:
  - type: custom:light-controls-row
    entity: light.lamp
  - type: custom:light-controls-row
    entity: light.color_lamp
    show_color_sliders: true
    show_color_picker: true
    buttons:
      - name: Red
        service_data:
          color_name: red
      - name: Movie
        service_data:
          brightness_pct: 15
```

| Key | Description |
| --- | --- |
| `entity` | Required. A `light.*` entity. |
| `name`, `icon` | Optional overrides. The icon turns to the light's color while it is on (color lights only). |
| `expand` | `on` (default): controls show while the light is on. `always`: controls always show (disabled while off). `tap`: a small arrow on the row opens and closes them. |
| `show_brightness` | Default `true`. Brightness slider (1-100 %, sent as `brightness_pct`) for any dimmable light. |
| `show_color_temp` | Default `true`. Color temperature slider in Kelvin, using the light's own min and max, for lights that support color temperature. |
| `show_temp_buttons` | Default `true`. Warm (2700 K), Neutral (4000 K) and Cool (6000 K) buttons, clamped to the light's range; the one within 50 K of the current value is highlighted. |
| `show_color_sliders` | Default `false`. Hue and saturation sliders for color lights. |
| `show_color_picker` | Default `false`. A color picker for color lights (sends `rgb_color`). |
| `show_effect` | Default `false`. An effect drop-down when the light has an effect list. |
| `buttons` | Up to 12 buttons. Each has a `name` and `service_data`, which is sent to `light.turn_on` for this entity together with `entity_id`. |

Tap the icon or name to open the light's more-info dialog. Sliders send their value when you release them, so dragging does not flood the light, and a state update arriving mid-drag will not move the slider under your finger.

The camelCase spellings `showColorPicker`, `showColorSliders`, `showBrightness` and `showColorTemp` are accepted as aliases.

There is no visual editor: Home Assistant's entities card edits custom rows as YAML.

## Example dashboard

A small sample view you can paste into the raw configuration editor (replace the placeholder entity ids with your own):

```yaml
title: Lights
path: lights
type: sections
max_columns: 1
sections:
  - type: grid
    cards:
      - type: entities
        title: Living room
        entities:
          - type: custom:light-controls-row
            entity: light.floor_lamp
            show_color_sliders: true
          - type: custom:light-controls-row
            entity: light.ceiling
          - type: custom:light-controls-row
            entity: light.reading
            expand: tap
      - type: grid
        columns: 2
        square: false
        cards:
          - type: tile
            entity: climate.thermostat
          - type: tile
            entity: cover.garage_door
          - type: tile
            entity: lock.front_door
          - type: tile
            entity: media_player.tv
```

8 more ready-made views (living room, bedroom, kitchen, cameras, security, energy, mobile) are in the Home Dashboard Layout Pack ($9): https://dashpack.judestrahm.workers.dev/

## Coming from `custom:light-entity-row`

That row (`custom-cards/light-entity-row`) has not been updated since early 2023. It still depends on Polymer, which Home Assistant removed in 2023.5, and its issues report that it stopped working (#25), that the slider disappeared (#20) and that it refuses to update (#23, #22). This row is an independent rewrite that accepts the same option names, so most configs work after changing the type:

1. Change `type: custom:light-entity-row` to `type: custom:light-controls-row`.
2. Remove the old resource (or uninstall it in HACS) and install this one.
3. Options:

| Old option | Here |
| --- | --- |
| `entity`, `name`, `icon` | same |
| `showColorPicker` | `show_color_picker` (the old spelling works too) |
| `showColorSliders` | `show_color_sliders` (the old spelling works too) |
| `buttons` with `name` and `service_data` | same |
| temperature buttons | on by default (`show_temp_buttons`); values are my own (2700 / 4000 / 6000 K), not copied from the old row |
| _(none)_ | new: `expand`, `show_brightness`, `show_color_temp`, `show_effect`, a Kelvin temperature slider |

4. Check the look: the layout is similar in spirit but not pixel-identical, and the old option names come from its README, not from running it.

This project is not affiliated with the author of that row.

## Testing

23 jsdom tests run against a mocked `hass` (`npm test`). The row was also loaded in a real Home Assistant 2026.11 with the demo lights: the brightness slider, hue slider and on/off toggle changed the real light states correctly (brightness 30 % became 76/255, hue 120 gave green RGB), the controls hid when the light turned off, and there were no console errors. Not tested: real hardware, or lights whose integration reports unusual color modes (for example xy-only lights, or Kelvin attributes missing); the effect drop-down and color picker were exercised in jsdom only, not in a real browser interaction.

## More cards by the same author

- [activity-feed-card](https://github.com/JUDESTRAHM/activity-feed-card): Activity feed card for Home Assistant: entity changes, calendar events and notifications in one timeline (maintained replacement for home-feed-card) (in HACS default)
- [lovelace-room-banner-card](https://github.com/JUDESTRAHM/lovelace-room-banner-card): Home Assistant Lovelace card: a linkable room banner with a heading and live entity glances. Dependency-free, with a visual editor (in HACS default)
- [lovelace-glance-weather-card](https://github.com/JUDESTRAHM/lovelace-glance-weather-card): A compact Home Assistant weather card: condition, temperature, high/low and a few details, with a visual editor (in HACS default)
- [lovelace-round-sensor-card](https://github.com/JUDESTRAHM/lovelace-round-sensor-card): Circular gauge card for Home Assistant: one sensor as a ring with color stops. Maintained replacement for circle-sensor-card (in HACS default)
- [lovelace-camera-wall-card](https://github.com/JUDESTRAHM/lovelace-camera-wall-card): Lovelace camera card: one big camera plus thumbnails, jumps to the camera with motion. Visual editor, no dependencies (in HACS default)
- [lovelace-board-monitor-card](https://github.com/JUDESTRAHM/lovelace-board-monitor-card): Status card for single-board computers reporting over MQTT: temperature, CPU, memory, disk, OS, updates (in HACS default)
- [lovelace-entity-panel-card](https://github.com/JUDESTRAHM/lovelace-entity-panel-card): Shows the controls of an entity's more-info dialog inline as a Home Assistant card (in HACS default)
- [lovelace-zha-device-table-card](https://github.com/JUDESTRAHM/lovelace-zha-device-table-card): Sortable table of ZHA (Zigbee) devices with LQI, RSSI, availability and last seen for Home Assistant dashboards (in HACS default)
- [lovelace-desk-height-card](https://github.com/JUDESTRAHM/lovelace-desk-height-card): Sit/stand desk card for Home Assistant: live height, animated desk drawing, up/down/stop and height presets. Replaces the unmaintained linak-desk-card (in HACS default)
- [lovelace-energy-wheel-card](https://github.com/JUDESTRAHM/lovelace-energy-wheel-card): Home Assistant card: solar, grid, home and battery as a wheel of animated arrows, with power, energy and money views (HACS custom repository; default listing pending)
- [lovelace-media-shelf-card](https://github.com/JUDESTRAHM/lovelace-media-shelf-card): Home Assistant card: browse playlists or albums of a media player as a cover grid, pick the speaker, tap to play (HACS custom repository; default listing pending)
- [lovelace-light-popup-sheet-card](https://github.com/JUDESTRAHM/lovelace-light-popup-sheet-card): Home Assistant light tile that opens a full-screen sheet with a big brightness slider and action buttons. Replaces the unmaintained light-popup-card (HACS custom repository; default listing pending)

## Development

```
npm install
npm test
npm run screenshot
```

MIT licensed.
