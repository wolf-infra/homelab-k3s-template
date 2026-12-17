# Rack status LED

One microcontroller drives a single **4 mm 5 V WS2812B/SK6812-2020 strip** (120 LED/m or more).
It slides into a printed carrier that drops into a slot on the inner face of the front-left
post, LEDs facing forward. Each server's bezel carries a white light bar that glows the colour
of the pixels behind it, so a plate or server comes out without unplugging anything. Map each slot to the strip's LEDs behind its light bar (about 5 per
U at 144–160 LED/m). A small controller in K3s tells it what each slot should show.

```
K3s API ──► rack-led controller (pod on the host node) ──USB serial──► Pico/ESP32 ──DIN──► pixel 1 ─► pixel 2 ─► …
```

| Colour | State | Trigger |
|---|---|---|
| Dim emerald | OK | Node `Ready`, no pressure, Longhorn node and disks healthy |
| Amber | WARN | Disk/memory/PID pressure, or a Longhorn node or disk that isn't ready or schedulable |
| Solid red | DOWN | Node `NotReady`, or missing from the API |
| Blinking purple | LOCATE | `kubectl label node <name> homelab.io/locate=true` (remove with `homelab.io/locate-`) |
| Slow amber blink (all pixels) | WATCHDOG | No frame for 10 s: the controller, its host or the USB link is dead |

Power the Pico from two sources so red stays visible when a node goes down: its USB port from
`rack_led_host` (data + power), and a second node's USB port (or a USB charger on the power
bar) into VSYS through a 1N5817 Schottky. The Pico's own diode on VBUS makes it an OR.

## Zero-RF

- **Raspberry Pi Pico (non-W) is the recommended board:** it has no radio hardware at all.
- An ESP32 works too. TinyGo includes no Wi-Fi or Bluetooth stack for it, so the radios are never initialized.
- Either way, the only link is wired USB serial.

## Wiring

| From | To |
|---|---|
| Pico VSYS (from either USB source) | strip 5 V (the dim status colours draw ~0.1 A) |
| GND | strip GND **and** MCU GND (common ground) |
| MCU GPIO16 → 74AHCT125 level shifter → | strip DIN (3-pin JST, slot to slot behind the lenses) |
| MCU USB | the host node named in `rack_led_host` |

A 330 Ω resistor in series on DIN and a 1000 µF capacitor across 5 V/GND at the strip are
cheap insurance. Set `numPixels` in the firmware to your slot count.

## Firmware

```sh
cd firmware
tinygo flash -target=pico .                  # or -target=esp32-coreboard-v2
```

The serial protocol is one line per frame: `S` + one byte per slot (`O` `W` `D` `L` `-`) + `\n`.

## Controller

- A pure-Go binary built on the standard library only, shipped as a `FROM scratch` image.
  It polls the API every 2 s and has a unit test for the state logic: `go test ./...`.
- The udev rule (`udev/99-rack-led.rules`) creates `/dev/rack-led`. Ansible installs it on
  `rack_led_host`. Check the USB IDs with `udevadm info -a /dev/ttyACM0`.

## Enable

1. Push to `main`. The `rack-led-image` workflow publishes `ghcr.io/<you>/<repo>/rack-led-controller`.
   Make that package **public** (it contains no secrets), or add an image pull secret.
2. Set `rack_led_host`, `rack_led_slots` (top-to-bottom; `-` marks an empty slot) and `rack_led_image` in `vars.yml`, then re-run `bootstrap.yml`.
3. Uncomment `rack-led.yaml` in `kubernetes/apps/kustomization.yaml`.
