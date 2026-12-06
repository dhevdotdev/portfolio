// Package dates reads the dates data/*.json is written with: "Jun 2024", "2020", "Present".
package dates

import (
	"regexp"
	"strconv"
	"strings"
)

var (
	hasYear    = regexp.MustCompile(`\d{4}`)
	monthYear  = regexp.MustCompile(`(?:([A-Za-z]{3})[A-Za-z]*\s+)?(\d{4})`)
	startsWord = regexp.MustCompile(`^[A-Za-z]{3}`)
	months     = []string{"jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"}
)

// Edge says which end of a range a date is, which decides what a bare year means.
type Edge int

const (
	Start Edge = iota
	End
)

// IsOpen reports whether a range is still running: its end is "Present", not a date.
func IsOpen(end string) bool {
	return !hasYear.MatchString(end)
}

// HasMonth reports whether a date names its month, not only its year.
func HasMonth(text string) bool {
	return startsWord.MatchString(text)
}

// Months turns a date into a count of months since year 0, so ranges compare. A bare year
// means January at the start of a range and December at its end. False when there is no year.
func Months(text string, edge Edge) (int, bool) {
	found := monthYear.FindStringSubmatch(text)
	if found == nil {
		return 0, false
	}
	year, _ := strconv.Atoi(found[2])
	month := 0
	if edge == End {
		month = 11
	}
	if found[1] != "" {
		month = 0
		for i, name := range months {
			if name == strings.ToLower(found[1]) {
				month = i
			}
		}
	}
	return year*12 + month, true
}

// Range joins two dates as "Jun 2024 – Present". The spaces inside each date do not break,
// so a date never wraps in the middle.
func Range(start, end string) string {
	return strings.ReplaceAll(start, " ", "\u00a0") + " – " + strings.ReplaceAll(end, " ", "\u00a0")
}
