package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	_ "embed"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"
)

//go:embed build/runtime.zip
var data []byte

func unpack(dest string) error {
	r, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return err
	}
	for _, f := range r.File {
		if !filepath.IsLocal(f.Name) {
			return fmt.Errorf("invalid file")
		}
		name := filepath.Join(dest, f.Name)
		if err = os.MkdirAll(filepath.Dir(name), 0700); err != nil {
			return err
		}
		src, e := f.Open()
		if e != nil {
			return e
		}
		out, e := os.Create(name)
		if e != nil {
			src.Close()
			return e
		}
		_, e = io.Copy(out, src)
		src.Close()
		closed := out.Close()
		if e != nil {
			return e
		}
		if closed != nil {
			return closed
		}
	}
	return nil
}
func run() error {
	base, err := os.UserCacheDir()
	if err != nil {
		return err
	}
	root := filepath.Join(base, "EGS АutoGift")
	dir := filepath.Join(root, fmt.Sprintf("app-%x", sha256.Sum256(data))[:16])
	if _, err = os.Stat(filepath.Join(dir, "ready")); err != nil {
		if err = unpack(dir); err != nil {
			return err
		}
		if err = os.WriteFile(filepath.Join(dir, "ready"), nil, 0600); err != nil {
			return err
		}
	}
	self, err := os.Executable()
	if err != nil {
		return err
	}
	target := filepath.Join(root, "EGS АutoGift.exe")
	if self != target {
		if _, e := os.Stat(filepath.Join(dir, "installed")); e != nil {
			src, e := os.ReadFile(self)
			if e != nil {
				return e
			}
			if e = os.WriteFile(target, src, 0700); e != nil {
				return e
			}
			os.WriteFile(filepath.Join(dir, "installed"), nil, 0600)
		}
	}
	args := []string{"desktop.cjs"}
	if len(os.Args) > 1 && os.Args[1] == "--background" {
		args = append(args, "--background")
	}
	cmd := exec.Command(filepath.Join(dir, "node.exe"), args...)
	cmd.Dir = dir
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	return cmd.Run()
}
func main() {
	if err := run(); err != nil {
		msg, _ := syscall.UTF16PtrFromString("Не удалось запустить приложение. Проверьте браузер по умолчанию и доступ к папке LocalAppData. " + err.Error())
		title, _ := syscall.UTF16PtrFromString("EGS АutoGift")
		syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(msg)), uintptr(unsafe.Pointer(title)), 16)
	}
}
