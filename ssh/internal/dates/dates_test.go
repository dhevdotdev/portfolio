package dates

import "testing"

func TestMonths(t *testing.T) {
	for _, c := range []struct {
		text string
		edge Edge
		want int
		ok   bool
	}{
		{"Jun 2024", Start, 2024*12 + 5, true},
		{"June 2024", End, 2024*12 + 5, true},
		{"jan 2020", Start, 2020 * 12, true},
		// A bare year is January where a range starts and December where it ends.
		{"2020", Start, 2020 * 12, true},
		{"2024", End, 2024*12 + 11, true},
		{"Present", End, 0, false},
		{"", Start, 0, false},
	} {
		got, ok := Months(c.text, c.edge)
		if got != c.want || ok != c.ok {
			t.Errorf("Months(%q, %v) = %d, %v; want %d, %v", c.text, c.edge, got, ok, c.want, c.ok)
		}
	}
}

func TestOpenAndUndatedEnds(t *testing.T) {
	if !IsOpen("Present") || !IsOpen("") || IsOpen("Jul 2026") || IsOpen("2024") {
		t.Errorf("a range is open only when its end has no year")
	}
	if !HasMonth("Nov 2020") || HasMonth("2024") {
		t.Errorf("HasMonth should tell a month and year from a year alone")
	}
}

func TestRangeDoesNotBreakInsideADate(t *testing.T) {
	if got := Range("Jun 2024", "Present"); got != "Jun\u00a02024 – Present" {
		t.Errorf("Range = %q", got)
	}
}
