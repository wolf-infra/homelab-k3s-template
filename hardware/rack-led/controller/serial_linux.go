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
	// Through SyscallConn, not f.Fd(): Fd() switches the file to blocking mode, which would
	// make SetWriteDeadline (a stuck USB endpoint) a no-op.
	rc, err := f.SyscallConn()
	if err != nil {
		f.Close()
		return nil, err
	}
	var errno syscall.Errno
	if err := rc.Control(func(fd uintptr) {
		_, _, errno = syscall.Syscall(syscall.SYS_IOCTL, fd, syscall.TCSETS, uintptr(unsafe.Pointer(&t)))
	}); err != nil {
		f.Close()
		return nil, err
	}
	if errno != 0 {
		f.Close()
		return nil, errno
	}
	return f, nil
}
