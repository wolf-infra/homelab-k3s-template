# Rack status LED

One microcontroller drives a single **4 mm 5 V WS2812B/SK6812-2020 strip** (120 LED/m or more).
It slides into a printed carrier that drops into a slot on the inner face of the front-left
post, LEDs facing forward. Each server's bezel carries a white light bar that glows the colour
of the pixels behind it, so a plate or server comes out without unplugging anything. The
firmware works out which pixels sit behind each U's light bar (4–5 per U at 120 LED/m) and keeps
the ones under the plate seams dark. A small controller in K3s tells it what each U should show.

```
K3s API ──► rack-led controller (pod on the host node) ──USB serial──► RP2040 (Zero/Pico) ──DIN──► pixel 1 ─► pixel 2 ─► …
```

| Colour | State | Trigger |
|---|---|---|
| Dim emerald | OK | Node `Ready`, no pressure, Longhorn node and disks healthy |
| Amber | WARN | Disk/memory/PID pressure, or a Longhorn node or disk that isn't ready or schedulable |
| Solid red | DOWN | Node `NotReady`, or missing from the API |
| Blinking purple | LOCATE | `kubectl label node <name> homelab.io/locate=true` (remove with `homelab.io/locate-`) |
| Slow amber blink (all pixels) | WATCHDOG | No valid frame for 10 s: the controller, its host, the USB link, the API or its RBAC is broken, or `rack_led_slots` has the wrong length |

**Power.** The simplest setup powers everything from `rack_led_host`'s USB port (data and
power in one cable): about 75 mA all green, under 300 mA with every U blinking locate. If that
node loses power the strip goes dark, which is still a signal.
With a **Pico / Pico 2** you can add a second source so red stays visible: a second node's USB
port (or a USB charger on the power bar) into VSYS through a 1N5817 Schottky; the Pico's own
diode on VBUS makes it an OR. The **RP2040-Zero** has no VSYS pin: keep it on one source.

## Zero-RF

- **An RP2040 board is recommended:** the RP2040-Zero (smallest, cheapest) or a Pico / Pico 2
  (not the W). No radio hardware at all.
- An ESP32 works too. TinyGo includes no Wi-Fi or Bluetooth stack for it, so the radios are never initialized.
- Either way, the only link is wired USB serial.

## Wiring

| From | To |
|---|---|
| MCU 5 V (Zero) or VSYS (Pico) | strip 5 V |
| GND | strip GND **and** MCU GND (common ground) |
| MCU GPIO15 → 74AHCT125 level shifter → | strip DIN (3-pin JST at the top of the post) |
| MCU USB | the host node named in `rack_led_host` |

A 330 Ω resistor in series on DIN and a 47–100 µF capacitor across 5 V/GND at the strip are
cheap insurance (more capacitance can trip a host USB port at plug-in). Skipping the
74AHCT125? The strip wants 3.5 V on DIN at 5 V; power it through a 1N4001 (about 4.2 V) so the
3.3 V signal is in spec. Tie the unused 74AHCT125 inputs to GND.

## Firmware

```sh
cd firmware
tinygo flash -target=pico .                  # Pico 2: -target=pico2, RP2040-Zero: -target=waveshare-rp2040-zero
go test ./layout                             # the pixel-to-U map, on the host
```

Set `rackU`, `ledsPerM` and `ledPin` at the top of `main.go` (GPIO15 by default: on the
RP2040-Zero GPIO16 is the onboard LED; on an ESP32 use GPIO16, 15 is a strapping pin). A hardware
watchdog reboots the board if the loop ever hangs, and frames of the wrong length are ignored.
If the bars look unevenly lit, nudge `offsetMM` (where the first pixel starts below the top U).

The serial protocol is one line per frame: `S` + one byte per U, top to bottom (`O` `W` `D` `L` `-`) + `\n`.

## Controller

- A pure-Go binary built on the standard library only, shipped as a `FROM scratch` image.
  It polls the API every 2 s and has a unit test for the state logic: `go test ./...`.
- The udev rule (`udev/99-rack-led.rules`) creates `/dev/rack-led`. Ansible installs it on
  `rack_led_host` (RP2040 under TinyGo: `2e8a:000a` Pico/Pico 2, `2e8a:0003` RP2040-Zero; it
also tells ModemManager to leave the port alone). Check with `udevadm info -a /dev/ttyACM0`.

## Enable

1. Push to `main`. The `rack-led-image` workflow publishes `ghcr.io/<you>/<repo>/rack-led-controller`.
   Make that package **public** (it contains no secrets), or add an image pull secret.
2. Set `rack_led_host`, `rack_led_slots` (one entry per U, top to bottom; `-` for a U without a node) and `rack_led_image` (pin a `:vX.Y.Z` tag) in `vars.yml`, then re-run `site.yml` (`prepare.yml` installs the udev rule, `bootstrap.yml` the settings).
3. Uncomment `rack-led.yaml` in `kubernetes/apps/kustomization.yaml`.
