// Package layout maps the pixels of the status strip to rack U slots. Plain Go
// (no machine package), so it is tested on the host with `go test`.
package layout

const uMM = 44.45 // one rack unit

// Light bar span inside each U, measured from the top of that U (the bars are
// 3.6 mm clear of the plate seams). Pixels outside it would only light the seam.
const barTop, barBottom = 3.6, uMM - 3.6

// Map returns, for each pixel, the slot it lights (0 = top U) or -1 for a pixel
// that sits under a seam or past the last U. The strip runs top to bottom with
// its first pixel's centre offsetMM + half a pitch below the top of the top U.
func Map(slots int, ledsPerM, offsetMM float64) []int {
	pitch := 1000 / ledsPerM
	n := max(0, int((float64(slots)*uMM-offsetMM)/pitch))
	m := make([]int, n)
	for k := range m {
		pos := offsetMM + (float64(k)+0.5)*pitch
		s := int(pos / uMM)
		in := pos - float64(s)*uMM
		m[k] = -1
		if pos >= 0 && s < slots && in >= barTop && in <= barBottom {
			m[k] = s
		}
	}
	return m
}
