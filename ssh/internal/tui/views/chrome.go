package views

import (
	"strconv"
	"strings"

	"portfolio-ssh/internal/theme"
)

// RailWidth is how wide the index is when it stands beside the page.
const RailWidth = 16

// Rail draws the index as a column RailWidth wide: every section with how many entries it
// holds, and the one being read marked. active is -1 on the hero, where no section is being read.
func Rail(sections []Section, active int, s theme.Styles) []string {
	out := make([]string, len(sections))
	for i, section := range sections {
		mark, label, count := "  ", s.Quiet, s.Recede
		if i == active {
			mark, label, count = s.Now.Render("▌")+" ", s.Strong, s.Now
		}
		line := mark + label.Render(section.Label)
		if section.Count >= 0 {
			number := strconv.Itoa(section.Count)
			line = pad(line, RailWidth-len(number)) + count.Render(number)
		}
		out[i] = pad(line, RailWidth)
	}
	return out
}

// Bar draws the index as two rows across the top of a narrow screen: the sections, and a rule
// that is heavy under the one being read. Where the names do not fit, it names that one alone.
func Bar(sections []Section, active, limit int, s theme.Styles) []string {
	names := make([]string, len(sections))
	total := 0
	for i, section := range sections {
		names[i] = section.Label
		total += width(section.Label)
	}
	const between = 2
	if total+between*(len(sections)-1) > limit {
		place := s.Quiet.Render("Top")
		if active >= 0 {
			of := strconv.Itoa(active+1) + "/" + strconv.Itoa(len(sections))
			place = pad(s.Strong.Render(names[active]), limit-len(of)) + s.Recede.Render(of)
		}
		return []string{place, s.Hairline.Render(strings.Repeat("─", limit))}
	}

	var line, rule strings.Builder
	for i, name := range names {
		if i > 0 {
			line.WriteString(strings.Repeat(" ", between))
			rule.WriteString(s.Hairline.Render(strings.Repeat("─", between)))
		}
		if i == active {
			line.WriteString(s.Strong.Render(name))
			rule.WriteString(s.Now.Render(strings.Repeat("━", width(name))))
			continue
		}
		line.WriteString(s.Quiet.Render(name))
		rule.WriteString(s.Hairline.Render(strings.Repeat("─", width(name))))
	}
	if rest := limit - width(line.String()); rest > 0 {
		rule.WriteString(s.Hairline.Render(strings.Repeat("─", rest)))
	}
	return []string{line.String(), rule.String()}
}

// key is one line of the help: the keys, then what they do.
type key struct{ keys, does string }

var keys = []key{
	{"tab  shift+tab", "next, previous section"},
	{"1 to 6", "go to a section"},
	{"j  k  ↓  ↑", "scroll a line, where a section is longer than the screen"},
	{"space  b", "scroll a screen"},
	{"d  u", "scroll half a screen"},
	{"g  G", "start, end of the section"},
	{"?", "these keys"},
	{"q", "quit"},
}

// Help lists the keys.
func Help(limit int, s theme.Styles) []string {
	column := 0
	for _, k := range keys {
		column = max(column, width(k.keys))
	}
	column += 3

	out := []string{s.Strong.Render("Keys"), ""}
	for _, k := range keys {
		if limit < column+16 {
			out = append(out, s.Text.Render(k.keys))
			out = append(out, indent(each(s.Quiet, wrap(k.does, limit-2)), 2)...)
			continue
		}
		out = append(out, beside([]string{s.Text.Render(k.keys)}, column, each(s.Quiet, wrap(k.does, limit-column)))...)
	}
	out = append(out, "")
	note := "The mouse is left to your terminal, so text selects and links open the way they do anywhere else in it."
	return append(out, each(s.Quiet, wrap(note, min(limit, proseWidth)))...)
}

// Footer is the last row: the keys worth knowing on the left, and how far down the section the
// screen is on the right. place is empty when the section fits, and then scrolling is not
// offered. It says less as the screen narrows.
func Footer(limit int, helping bool, place string, s theme.Styles) string {
	hints := [][2]string{{"1-6", "go to"}, {"tab", "next section"}, {"?", "keys"}, {"q", "quit"}}
	if place != "" {
		hints = append([][2]string{{"j/k", "scroll"}}, hints...)
	}
	if helping {
		hints = [][2]string{{"?", "back to the page"}, {"q", "quit"}}
	}
	draw := func(hints [][2]string) string {
		parts := make([]string, len(hints))
		for i, hint := range hints {
			parts[i] = s.Prose.Render(hint[0]) + " " + s.Recede.Render(hint[1])
		}
		return strings.Join(parts, "   ")
	}
	right := s.Recede.Render(place)
	// Drop hints from the front until the row fits; the last two are help and quit.
	for len(hints) > 2 && width(draw(hints))+2+width(right) > limit {
		hints = hints[1:]
	}
	left := draw(hints)
	if width(left)+2+width(right) > limit {
		return left
	}
	return pad(left, limit-width(right)) + right
}
