// rack-led polls Kubernetes for node and Longhorn health and writes one status
// frame per tick to the rack LED microcontroller over serial.
//
// Frame: "S" + one byte per slot + "\n", e.g. "SOOWD\n".
//
//	O ok (dim emerald)  W warn (amber)  D down (red)  L locate (purple blink)  - empty
//
// Every frame doubles as the heartbeat: the firmware falls back to slow amber
// blinking if frames stop, so a dead controller is visible on the rack.
package main

import (
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"
)

const (
	saDir       = "/var/run/secrets/kubernetes.io/serviceaccount"
	locateLabel = "homelab.io/locate"
	tick        = 2 * time.Second
)

type condition struct{ Type, Status string }

type node struct {
	Metadata struct {
		Name   string
		Labels map[string]string
	}
	Status struct{ Conditions []condition }
}

type lhNode struct {
	Metadata struct{ Name string }
	Status   struct {
		Conditions []condition
		DiskStatus map[string]struct{ Conditions []condition }
	}
}

func status(cs []condition, t string) string {
	for _, c := range cs {
		if c.Type == t {
			return c.Status
		}
	}
	return ""
}

// slotState decides one LED. Locate wins over everything so you can find a dead node.
func slotState(n *node, lh *lhNode) byte {
	if n == nil {
		return 'D'
	}
	if n.Metadata.Labels[locateLabel] == "true" {
		return 'L'
	}
	if status(n.Status.Conditions, "Ready") != "True" {
		return 'D'
	}
	for _, p := range []string{"DiskPressure", "MemoryPressure", "PIDPressure"} {
		if status(n.Status.Conditions, p) == "True" {
			return 'W'
		}
	}
	if lh != nil {
		for _, t := range []string{"Ready", "Schedulable"} {
			if status(lh.Status.Conditions, t) != "True" {
				return 'W'
			}
		}
		for _, d := range lh.Status.DiskStatus {
			for _, c := range d.Conditions {
				if c.Status != "True" {
					return 'W'
				}
			}
		}
	}
	return 'O'
}

func frame(slots []string, nodes map[string]*node, lh map[string]*lhNode) []byte {
	b := []byte{'S'}
	for _, s := range slots {
		if s == "-" || s == "" {
			b = append(b, '-')
			continue
		}
		b = append(b, slotState(nodes[s], lh[s]))
	}
	return append(b, '\n')
}

type kube struct {
	base string
	http *http.Client
}

func newKube() (*kube, error) {
	ca, err := os.ReadFile(saDir + "/ca.crt")
	if err != nil {
		return nil, err
	}
	pool := x509.NewCertPool()
	pool.AppendCertsFromPEM(ca)
	return &kube{
		base: "https://" + os.Getenv("KUBERNETES_SERVICE_HOST") + ":" + os.Getenv("KUBERNETES_SERVICE_PORT"),
		http: &http.Client{Timeout: 5 * time.Second, Transport: &http.Transport{TLSClientConfig: &tls.Config{RootCAs: pool}}},
	}, nil
}

// list GETs a collection; a 404 (e.g. Longhorn not installed) yields no items.
func list[T any](k *kube, path string) ([]T, error) {
	token, err := os.ReadFile(saDir + "/token") // re-read: projected tokens rotate
	if err != nil {
		return nil, err
	}
	req, _ := http.NewRequest(http.MethodGet, k.base+path, nil)
	req.Header.Set("Authorization", "Bearer "+strings.TrimSpace(string(token)))
	resp, err := k.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotFound {
		return nil, nil
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("GET %s: %s", path, resp.Status)
	}
	var out struct{ Items []T }
	return out.Items, json.NewDecoder(resp.Body).Decode(&out)
}

func main() {
	slots := strings.Split(os.Getenv("SLOTS"), ",")
	dev := os.Getenv("DEVICE")
	if dev == "" {
		dev = "/dev/rack-led"
	}
	port, err := openSerial(dev)
	if err != nil {
		log.Fatalf("open %s: %v", dev, err)
	}
	k, err := newKube()
	if err != nil {
		log.Fatalf("kubernetes client: %v", err)
	}
	log.Printf("driving %d slots on %s", len(slots), dev)

	for ; ; time.Sleep(tick) {
		ns, err := list[node](k, "/api/v1/nodes")
		if err != nil {
			// Skip the frame: the firmware watchdog turns the rack amber if this persists.
			log.Printf("list nodes: %v", err)
			continue
		}
		lhs, err := list[lhNode](k, "/apis/longhorn.io/v1beta2/namespaces/longhorn-system/nodes")
		if err != nil {
			log.Printf("list longhorn nodes: %v", err)
		}
		nodes := map[string]*node{}
		for i := range ns {
			nodes[ns[i].Metadata.Name] = &ns[i]
		}
		lh := map[string]*lhNode{}
		for i := range lhs {
			lh[lhs[i].Metadata.Name] = &lhs[i]
		}
		if _, err := port.Write(frame(slots, nodes, lh)); err != nil {
			log.Fatalf("write %s: %v", dev, err) // device unplugged: let Kubernetes restart us
		}
	}
}
