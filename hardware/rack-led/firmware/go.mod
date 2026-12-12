module github.com/your-user/homelab/hardware/rack-led/firmware

go 1.26

require tinygo.org/x/drivers v0.37.0

require (
	github.com/google/shlex v0.0.0-20191202100458-e7afc7fbc510 // indirect
	github.com/tinygo-org/pio v0.3.0 // indirect; Pico (rp2040) build only: plain `go mod tidy` drops it
)
