package views

import (
	"fmt"
	"math"
	"strconv"
	"strings"

	"github.com/charmbracelet/lipgloss"

	"portfolio-ssh/internal/career"
)

// cell is one column of the chart: a glyph and the style it is drawn in, nil for none.
type cell struct {
	glyph string
	style *lipgloss.Style
}

// drawCells renders a row of cells, styling each run of neighbours in one style once.
func drawCells(cells []cell) string {
	var b strings.Builder
	for i := 0; i < len(cells); {
		j := i
		run := ""
		for j < len(cells) && cells[j].style == cells[i].style {
			run += cells[j].glyph
			j++
		}
		if cells[i].style == nil {
			b.WriteString(run)
		} else {
			b.WriteString(cells[i].style.Render(run))
		}
		i = j
	}
	return b.String()
}

// column is where a point along the axis, 0 to 1, falls in a track of the given width.
func column(at float64, track int) int {
	return min(max(int(math.Round(at*float64(track))), 0), track)
}

/*
 * chart draws the history the way a tracer draws a request: one span per degree, job and role
 * on a shared time axis, to scale, so a promotion is the point where one span hands over to
 * the next. The right edge is now. Labels sit in the records' date column where there is
 * room for it, and above each span where there is not.
 */
func (pg page) chart(c *career.Career) []string {
	s := pg.s
	labels := 0
	if pg.limit >= besideFrom {
		labels = whenWidth + gapWidth
	}
	// The column after the track is its right edge.
	track := max(pg.limit-labels-1, 1)

	out := set(s.Strong, fmt.Sprintf("%d to now, to scale", c.From), pg.limit)
	out = append(out, s.Border.Render(strings.Repeat("─", pg.limit)), strings.Repeat(" ", labels)+pg.axis(c, track))
	empty := pg.track(c, nil, track)
	for i := range c.Spans {
		span := &c.Spans[i]
		nameStyle, in := s.Text, 0
		if span.Child {
			nameStyle, in = s.Prose, 2
		}
		bar := pg.track(c, span, track)

		if labels > 0 {
			label := set(nameStyle, span.Name, whenWidth-in)
			label = append(label, set(s.Quiet, span.When, whenWidth-in)...)
			tracks := make([]string, len(label))
			for row := range tracks {
				tracks[row] = empty
			}
			tracks[0] = bar
			out = append(out, beside(indent(label, in), labels, tracks)...)
			continue
		}

		if in+width(span.Name)+2+width(span.When) <= pg.limit {
			name := strings.Repeat(" ", in) + nameStyle.Render(span.Name)
			out = append(out, pad(name, pg.limit-width(span.When))+s.Quiet.Render(span.When))
		} else {
			out = append(out, indent(set(nameStyle, span.Name, pg.limit-in), in)...)
			out = append(out, indent(set(s.Quiet, span.When, pg.limit-in), in)...)
		}
		out = append(out, bar)
	}
	return out
}

// axis labels the years along the top of the chart, and its right edge as now.
func (pg page) axis(c *career.Career, track int) string {
	cells := make([]cell, track+1)
	for i := range cells {
		cells[i] = cell{glyph: " "}
	}
	write := func(at int, text string, style *lipgloss.Style) {
		for i, r := range text {
			cells[at+i] = cell{glyph: string(r), style: style}
		}
	}

	// Now comes first: it is the label that says what the right edge means.
	free := track + 1
	if track >= 16 {
		free = track - 3
		write(track-2, "now", &pg.s.Now)
	}
	// A year needs room for its label, so on a short axis only some years are named.
	every := 10
	for _, n := range []int{1, 2, 5} {
		if float64(n)*c.Year*float64(track) >= 5 {
			every = n
			break
		}
	}
	for _, tick := range c.Ticks {
		label := strconv.Itoa(tick.Year)
		at := column(tick.At, track)
		if (tick.Year-c.From)%every != 0 || at+len(label) > free {
			continue
		}
		write(at, label, &pg.s.Quiet)
	}
	return drawCells(cells)
}

// track draws one row of the chart: a rule at the start of every year and at the right edge,
// and the span's bar over them. A nil span draws the rules alone.
func (pg page) track(c *career.Career, span *career.Span, track int) string {
	s := pg.s
	cells := make([]cell, track+1)
	for i := range cells {
		cells[i] = cell{glyph: " "}
	}
	ruled := make([]bool, track+1)
	for _, tick := range c.Ticks {
		ruled[column(tick.At, track)] = true
	}
	ruled[track] = true
	for at := range cells {
		if ruled[at] {
			cells[at] = cell{glyph: "│", style: &s.Hairline}
		}
	}
	if span == nil {
		return drawCells(cells)
	}

	// Bars are placed to half a column, which is what the half-width line glyphs allow.
	halves := 2 * track
	from := column(span.At, halves)
	to := column(span.At+span.Length, halves)
	if span.Open {
		to = halves
	}
	to = max(to, min(from+1, halves))
	from = min(from, to-1)

	style := &s.Quiet
	if span.Open {
		style = &s.Now
		if span.Child {
			style = &s.Live
		}
	}
	// An end dated to the year only fades out over one year: the line thins, then breaks up.
	faded := []cell{{"┈", &s.Border}, {"╌", &s.Mark}, {"─", &s.Recede}}
	year := max(1, int(math.Round(c.Year*float64(track))))
	first, last := from/2, (to-1)/2
	// A bar that reaches only halfway into a column with a year rule stops at the rule, so a
	// span that ends with a year is seen to end on its line.
	if to%2 == 1 && ruled[last] && last > first {
		last--
		to--
	}
	if from%2 == 1 && ruled[first] && first < last {
		first++
		from++
	}
	for at := first; at <= last; at++ {
		drawn := cell{glyph: "━", style: style}
		switch {
		case 2*at < from:
			drawn.glyph = "╺"
		case 2*at+1 >= to:
			drawn.glyph = "╸"
		}
		if span.FadeEnd && last-at < year {
			drawn = faded[(last-at)*len(faded)/year]
		}
		if span.FadeStart && at-first < year {
			drawn = faded[(at-first)*len(faded)/year]
		}
		cells[at] = drawn
	}
	return drawCells(cells)
}
