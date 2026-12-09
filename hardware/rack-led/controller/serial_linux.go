package main

import (
	"os"
	"syscall"
	"unsafe"
)

// openSerial opens the port raw at 115200 8N1. USB CDC (Pico) ignores the baud
// rate; USB-UART bridges (ESP32 dev boards) need it.
func openSerial(path string) (*os.File, error) {
	f, err := os.OpenFile(path, os.O_RDWR|syscall.O_NOCTTY, 0)
	if err != nil {
		return nil, err
	}
	t := syscall.Termios{
		Cflag:  syscall.CS8 | syscall.CREAD | syscall.CLOCAL | syscall.B115200,
		Ispeed: syscall.B115200,
		Ospeed: syscall.B115200,
	}
	if _, _, errno := syscall.Syscall(syscall.SYS_IOCTL, f.Fd(), syscall.TCSETS, uintptr(unsafe.Pointer(&t))); errno != 0 {
		f.Close()
		return nil, errno
	}
	return f, nil
}
