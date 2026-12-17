package layout

import "testing"

func TestMap(t *testing.T) {
	m := Map(6, 120, 0)
	count := make([]int, 6)
	for _, s := range m {
		if s >= 0 {
			count[s]++
		}
	}
	for s, c := range count {
		if c < 4 || c > 5 { // 120 LED/m: 5.33 pixels per U, minus the seams
			t.Errorf("slot %d lights %d pixels, want 4-5 (%v)", s, c, m)
		}
	}
	if m[5] != -1 { // centre 45.8 mm: 1.4 mm into U 2, under the seam
		t.Errorf("pixel under the seam lights slot %d", m[5])
	}
	if got := len(Map(6, 120, 300)); got != 0 { // offset past the rack: no pixels, no panic
		t.Errorf("offset past the rack: %d pixels", got)
	}
	if got := Map(1, 120, -50); len(got) > 0 && got[0] != -1 { // pixels above the top U stay dark
		t.Errorf("pixel above the rack lights slot %d", got[0])
	}
	if got := len(Map(6, 144, 0)); got != 38 { // 266.7 mm / 6.94 mm
		t.Errorf("6U at 144/m: %d pixels, want 38", got)
	}
}
