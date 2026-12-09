// Rack status LED firmware (TinyGo). Reads status frames from USB serial and
// drives one WS2812B pixel per rack slot. No radio code is linked at all:
// TinyGo ships no Wi-Fi/Bluetooth stack for these boards, so the radios stay off.
//
// Build & flash:
//
//	tinygo flash -target=pico .                 # Raspberry Pi Pico (recommended: no radio hardware)
//	tinygo flash -target=esp32-coreboard-v2 .   # ESP32 dev board
//
// Protocol (from hardware/rack-led/controller): "S" + one byte per slot + "\n".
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
)

const (
	numPixels = 8                // one per rack slot, top to bottom
	ledPin    = machine.GPIO16   // DIN of the first pixel (through a 74AHCT125 level shifter ideally)
	watchdog  = 10 * time.Second // ~5 missed controller ticks
)

var (
	off    = color.RGBA{}
	ok     = color.RGBA{G: 24, B: 8}    // dim emerald: stays out of the way
	warn   = color.RGBA{R: 64, G: 28}   // amber
	down   = color.RGBA{R: 96}          // red
	locate = color.RGBA{R: 140, B: 200} // bright purple
	stale  = color.RGBA{R: 32, G: 14}   // dim amber for the watchdog blink
)

func main() {
	ledPin.Configure(machine.PinConfig{Mode: machine.PinOutput})
	strip := ws2812.NewWS2812(ledPin)
	serial := machine.Serial

	states := make([]byte, numPixels)
	pixels := make([]color.RGBA, numPixels)
	line := make([]byte, 0, numPixels+2)
	lastFrame := time.Time{} // zero: start in watchdog mode until the controller talks

	for {
		for serial.Buffered() > 0 {
			c, err := serial.ReadByte()
			if err != nil {
				break
			}
			if c != '\n' {
				if len(line) < cap(line) {
					line = append(line, c)
				}
				continue
			}
			if len(line) > 0 && line[0] == 'S' {
				for i := range states {
					states[i] = '-'
					if i+1 < len(line) {
						states[i] = line[i+1]
					}
				}
				lastFrame = time.Now()
			}
			line = line[:0]
		}

		now := time.Now()
		fast := now.UnixMilli()/250%2 == 0  // 2 Hz locate blink
		slow := now.UnixMilli()/1000%2 == 0 // 0.5 Hz watchdog blink
		alive := !lastFrame.IsZero() && now.Sub(lastFrame) < watchdog

		for i := range pixels {
			switch {
			case !alive:
				pixels[i] = pick(slow, stale)
			case states[i] == 'O':
				pixels[i] = ok
			case states[i] == 'W':
				pixels[i] = warn
			case states[i] == 'D':
				pixels[i] = down
			case states[i] == 'L':
				pixels[i] = pick(fast, locate)
			default:
				pixels[i] = off
			}
		}
		strip.WriteColors(pixels)
		time.Sleep(20 * time.Millisecond)
	}
}

func pick(on bool, c color.RGBA) color.RGBA {
	if on {
		return c
	}
	return off
}
