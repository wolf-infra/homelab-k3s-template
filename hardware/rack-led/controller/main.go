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
	"net"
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
	if !pool.AppendCertsFromPEM(ca) {
		return nil, fmt.Errorf("no certificates in %s/ca.crt", saDir)
	}
	// 3 s per call: two calls plus the 2 s tick stay inside the firmware's 10 s watchdog
	return &kube{
		base: "https://" + net.JoinHostPort(os.Getenv("KUBERNETES_SERVICE_HOST"), os.Getenv("KUBERNETES_SERVICE_PORT")),
		http: &http.Client{Timeout: 3 * time.Second, Transport: &http.Transport{TLSClientConfig: &tls.Config{RootCAs: pool}}},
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
	err = json.NewDecoder(resp.Body).Decode(&out)
	return out.Items, err
}

// parseSlots reads RACK_LED_SLOTS: one entry per U, top to bottom, "-" for a U without a node.
func parseSlots(env string) ([]string, error) {
	slots := strings.Split(env, ",")
	named := 0
	for i := range slots {
		slots[i] = strings.TrimSpace(slots[i])
		if slots[i] == "" {
			slots[i] = "-"
		}
		if slots[i] != "-" {
			named++
		}
	}
	if named == 0 {
		return nil, fmt.Errorf("SLOTS names no node (set rack_led_slots): %q", env)
	}
	return slots, nil
}

func main() {
	slots, err := parseSlots(os.Getenv("SLOTS"))
	if err != nil {
		log.Fatal(err)
	}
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

	lh := map[string]*lhNode{} // last good Longhorn snapshot: a failed call keeps it
	for ; ; time.Sleep(tick) {
		ns, err := list[node](k, "/api/v1/nodes?resourceVersion=0") // served from the API server cache
		if err != nil {
			// Skip the frame: the firmware watchdog turns the rack amber if this persists.
			log.Printf("list nodes: %v", err)
			continue
		}
		nodes := map[string]*node{}
		for i := range ns {
			nodes[ns[i].Metadata.Name] = &ns[i]
		}
		if lhs, err := list[lhNode](k, "/apis/longhorn.io/v1beta2/namespaces/longhorn-system/nodes?resourceVersion=0"); err != nil {
			log.Printf("list longhorn nodes (keeping the last state): %v", err)
		} else {
			lh = map[string]*lhNode{}
			for i := range lhs {
				lh[lhs[i].Metadata.Name] = &lhs[i]
			}
		}
		port.SetWriteDeadline(time.Now().Add(2 * time.Second)) // a hung board must not stall the loop
		if _, err := port.Write(frame(slots, nodes, lh)); err != nil {
			log.Fatalf("write %s: %v", dev, err) // unplugged or stuck: let Kubernetes restart us
		}
	}
}
