// Rack status LED firmware (TinyGo). Reads status frames from USB serial and
// drives the strip on the front-left post: each U lights the pixels behind its
// light bar (about 5), pixels under the plate seams stay dark. No radio code is linked at all:
// TinyGo ships no Wi-Fi/Bluetooth stack for these boards, so the radios stay off.
//
// Build & flash:
//
//	tinygo flash -target=pico .                 # Raspberry Pi Pico (recommended: no radio hardware)
//	tinygo flash -target=esp32-coreboard-v2 .   # ESP32 dev board
//
// Protocol (from hardware/rack-led/controller): "S" + one byte per U, top to bottom, + "\n".
//
//	O ok  W warn  D down  L locate  - off
//
// No frame for `watchdog` -> every pixel slow-blinks amber (controller or host is dead).
package main

import (
	"image/color"
	"machine"
	"time"

	"tinygo.org/x/drivers/ws2812"

	"github.com/your-user/homelab/hardware/rack-led/firmware/layout"
)

const (
	rackU    = 6                // U the strip covers, top to bottom
	ledsPerM = 120              // strip density (pixels per metre)
	offsetMM = 0.0              // first pixel's edge below the top of the top U: tune until each bar is evenly lit
	ledPin   = machine.GPIO15   // DIN of the first pixel (RP2040-Zero: its GPIO16 is the onboard LED; ESP32: use GPIO16, 15 is a strapping pin)
	watchdog = 10 * time.Second // ~5 missed controller ticks
)

var (
	off    = color.RGBA{}
	ok     = color.RGBA{G: 24, B: 8}   // dim emerald: stays out of the way
	warn   = color.RGBA{R: 64, G: 28}  // amber
	down   = color.RGBA{R: 96}         // red
	locate = color.RGBA{R: 80, B: 110} // purple: all U blinking stays under ~300 mA on USB power
	stale  = color.RGBA{R: 32, G: 14}  // dim amber for the watchdog blink
)

func main() {
	ledPin.Configure(machine.PinConfig{Mode: machine.PinOutput})
	strip := ws2812.NewWS2812(ledPin)
	serial := machine.Serial

	slotOf := layout.Map(rackU, ledsPerM, offsetMM) // pixel -> U (0 = top), -1 = dark
	states := make([]byte, rackU)
	pixels := make([]color.RGBA, len(slotOf))
	line := make([]byte, 0, rackU+1)                                        // a frame is exactly "S" + one byte per U; anything else is dropped
	lastFrame := time.Time{}                                                // zero: start in watchdog mode until the controller talks
	machine.Watchdog.Configure(machine.WatchdogConfig{TimeoutMillis: 2000}) // a hung loop reboots instead of freezing the colours
	machine.Watchdog.Start()
	bad := false

	for {
		for serial.Buffered() > 0 {
			c, err := serial.ReadByte()
			if err != nil {
				break
			}
			if c == '\r' {
				continue
			}
			if c != '\n' {
				if len(line) == cap(line) {
					bad = true
				} else {
					line = append(line, c)
				}
				continue
			}
			if !bad && len(line) == rackU+1 && line[0] == 'S' {
				copy(states, line[1:])
				lastFrame = time.Now()
			}
			line, bad = line[:0], false
		}

		now := time.Now()
		fast := now.UnixMilli()/250%2 == 0  // 2 Hz locate blink
		slow := now.UnixMilli()/1000%2 == 0 // 0.5 Hz watchdog blink
		alive := !lastFrame.IsZero() && now.Sub(lastFrame) < watchdog

		for i, s := range slotOf {
			switch {
			case s < 0:
				pixels[i] = off
			case !alive:
				pixels[i] = pick(slow, stale)
			case states[s] == 'O':
				pixels[i] = ok
			case states[s] == 'W':
				pixels[i] = warn
			case states[s] == 'D':
				pixels[i] = down
			case states[s] == 'L':
				pixels[i] = pick(fast, locate)
			default:
				pixels[i] = off
			}
		}
		strip.WriteColors(pixels)
		machine.Watchdog.Update()
		time.Sleep(20 * time.Millisecond)
	}
}

func pick(on bool, c color.RGBA) color.RGBA {
	if on {
		return c
	}
	return off
}
