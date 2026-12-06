// Package career lays the history out as spans on one time axis, the way the web page's
// career chart does (src/lib/career.ts). The two must agree, so the arithmetic is the same.
package career

import (
	"math"
	"sort"
	"time"

	"portfolio-ssh/internal/data"
	"portfolio-ssh/internal/dates"
)

// Span is one bar: a degree, a job, or a role within a job.
type Span struct {
	Name string
	When string
	// At is where the span starts along the axis and Length how much of it it covers. Both 0 to 1.
	At     float64
	Length float64
	// Open means still running: the span reaches the right edge of the chart, which is now.
	Open bool
	// Child marks a role inside the job above it.
	Child bool
	// FadeStart and FadeEnd mark an end dated to the year only. Its month is not known, so the
	// bar fades there over one year instead of pretending to one.
	FadeStart bool
	FadeEnd   bool
}

// Tick is the start of a year on the axis.
type Tick struct {
	Year int
	At   float64
}

type Career struct {
	// From is the year the axis starts in.
	From int
	// Year is one year as a share of the axis.
	Year  float64
	Ticks []Tick
	// Spans holds the degree, the jobs and the roles within them, oldest first.
	Spans []Span
}

// row is a span in months since year 0. The end is exclusive, and now while the range is open.
type row struct {
	Span
	start, end float64
}

func newRow(name, start, end string, child bool, now float64) (row, bool) {
	from, ok := dates.Months(start, dates.Start)
	if !ok {
		return row{}, false
	}
	open := dates.IsOpen(end)
	until := now
	if !open {
		month, _ := dates.Months(end, dates.End)
		until = float64(month + 1)
	}
	return row{
		Span: Span{
			Name:      name,
			When:      dates.Range(start, end),
			Open:      open,
			Child:     child,
			FadeStart: !dates.HasMonth(start),
			FadeEnd:   !open && !dates.HasMonth(end),
		},
		start: float64(from),
		end:   until,
	}, true
}

// Build draws the history on an axis that runs from the January of the earliest year to now.
// It returns nil when the data holds nothing to draw.
func Build(education data.Education, experience data.Experience, now time.Time) *Career {
	now = now.UTC()
	end := float64(now.Year()*12+int(now.Month())-1) + float64(now.Day())/31

	var groups [][]row
	for _, school := range education.Items {
		if r, ok := newRow(school.Degree, school.Start, school.End, false, end); ok {
			groups = append(groups, []row{r})
		}
	}
	for _, job := range experience.Items {
		head, ok := newRow(job.Company, job.Start, job.End, false, end)
		if !ok {
			continue
		}
		group := []row{head}
		if len(job.Roles) > 1 {
			var roles []row
			for _, role := range job.Roles {
				if r, ok := newRow(role.Title, role.Start, role.End, true, end); ok {
					roles = append(roles, r)
				}
			}
			sort.SliceStable(roles, func(a, b int) bool { return roles[a].start < roles[b].start })
			group = append(group, roles...)
		}
		groups = append(groups, group)
	}
	if len(groups) == 0 {
		return nil
	}
	sort.SliceStable(groups, func(a, b int) bool { return groups[a][0].start < groups[b][0].start })

	var rows []row
	earliest := math.Inf(1)
	for _, group := range groups {
		for _, r := range group {
			rows = append(rows, r)
			earliest = math.Min(earliest, r.start)
		}
	}
	start := math.Floor(earliest/12) * 12
	total := end - start

	c := &Career{From: int(start / 12), Year: 12 / total}
	for year := c.From; float64(year*12) <= end; year++ {
		c.Ticks = append(c.Ticks, Tick{Year: year, At: (float64(year*12) - start) / total})
	}
	for _, r := range rows {
		span := r.Span
		span.At = (r.start - start) / total
		span.Length = (r.end - r.start) / total
		c.Spans = append(c.Spans, span)
	}
	return c
}
