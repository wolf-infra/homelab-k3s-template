package main

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestFrame(t *testing.T) {
	var nodes []node
	if err := json.Unmarshal([]byte(`[
	  {"metadata":{"name":"ok"},"status":{"conditions":[{"type":"Ready","status":"True"}]}},
	  {"metadata":{"name":"notready"},"status":{"conditions":[{"type":"Ready","status":"Unknown"}]}},
	  {"metadata":{"name":"pressure"},"status":{"conditions":[{"type":"Ready","status":"True"},{"type":"DiskPressure","status":"True"}]}},
	  {"metadata":{"name":"lhbad"},"status":{"conditions":[{"type":"Ready","status":"True"}]}},
	  {"metadata":{"name":"locate","labels":{"homelab.io/locate":"true"}},"status":{"conditions":[{"type":"Ready","status":"False"}]}}
	]`), &nodes); err != nil {
		t.Fatal(err)
	}
	var lhs []lhNode
	if err := json.Unmarshal([]byte(`[
	  {"metadata":{"name":"ok"},"status":{"conditions":[{"type":"Ready","status":"True"},{"type":"Schedulable","status":"True"}],
	   "diskStatus":{"d1":{"conditions":[{"type":"Ready","status":"True"}]}}}},
	  {"metadata":{"name":"lhbad"},"status":{"conditions":[{"type":"Ready","status":"True"},{"type":"Schedulable","status":"True"}],
	   "diskStatus":{"d1":{"conditions":[{"type":"Schedulable","status":"False"}]}}}}
	]`), &lhs); err != nil {
		t.Fatal(err)
	}
	nm := map[string]*node{}
	for i := range nodes {
		nm[nodes[i].Metadata.Name] = &nodes[i]
	}
	lm := map[string]*lhNode{}
	for i := range lhs {
		lm[lhs[i].Metadata.Name] = &lhs[i]
	}

	got := string(frame([]string{"ok", "notready", "pressure", "lhbad", "locate", "-", "gone"}, nm, lm))
	if want := "SODWWL-D\n"; got != want {
		t.Fatalf("frame = %q, want %q", got, want)
	}
}

func TestParseSlots(t *testing.T) {
	got, err := parseSlots(" -, -,srv-01 ,,srv-02")
	if err != nil || strings.Join(got, ",") != "-,-,srv-01,-,srv-02" {
		t.Errorf("parseSlots = %q, %v", got, err)
	}
	if _, err := parseSlots(""); err == nil {
		t.Error("empty SLOTS accepted: the rack would stay dark with no error")
	}
}
