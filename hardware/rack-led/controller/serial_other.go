//go:build !linux

package main

import (
	"errors"
	"os"
)

func openSerial(string) (*os.File, error) { return nil, errors.New("serial is linux-only") }
