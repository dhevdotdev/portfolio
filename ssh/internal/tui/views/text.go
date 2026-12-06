package views

import (
	"regexp"
	"strings"

	"github.com/charmbracelet/lipgloss"
	"github.com/charmbracelet/x/ansi"

	"portfolio-ssh/internal/theme"
)

// nbsp joins words that must stay on one line. It is shown as an ordinary space.
const nbsp = "\u00a0"

var (
	openDouble = regexp.MustCompile(`(^|[\s(\[{—–-])"`)
	openSingle = regexp.MustCompile(`(^|[\s(\[{—–-])'`)
)

// typeset sets the straight quotes and apostrophes the data is typed with as typographic ones.
func typeset(text string) string {
	text = openDouble.ReplaceAllString(text, "${1}“")
	text = strings.ReplaceAll(text, `"`, "”")
	text = openSingle.ReplaceAllString(text, "${1}‘")
	return strings.ReplaceAll(text, "'", "’")
}

// width is how many columns a string takes on screen, whatever styling it carries.
func width(s string) int {
	return lipgloss.Width(s)
}

// pad fills s out with spaces to n columns. Longer strings are left as they are.
func pad(s string, n int) string {
	if gap := n - width(s); gap > 0 {
		return s + strings.Repeat(" ", gap)
	}
	return s
}

// chop cuts a word that is wider than a whole line into pieces that fit.
func chop(word string, limit int) []string {
	var pieces []string
	piece, used := "", 0
	for _, r := range word {
		w := width(string(r))
		if used+w > limit && piece != "" {
			pieces = append(pieces, piece)
			piece, used = "", 0
		}
		piece += string(r)
		used += w
	}
	return append(pieces, piece)
}

// wrap breaks text into lines of at most limit columns, at spaces. A word too long for a line
// is cut. Words joined by nbsp stay together.
func wrap(text string, limit int) []string {
	limit = max(limit, 1)
	var lines []string
	line := ""
	for _, word := range strings.Split(text, " ") {
		if word == "" {
			continue
		}
		pieces := []string{word}
		if width(word) > limit {
			pieces = chop(word, limit)
		}
		for _, piece := range pieces {
			switch {
			case line == "":
				line = piece
			case width(line)+1+width(piece) <= limit:
				line += " " + piece
			default:
				lines = append(lines, line)
				line = piece
			}
		}
	}
	if line != "" {
		lines = append(lines, line)
	}
	return lines
}

// each renders every line in one style.
func each(style lipgloss.Style, lines []string) []string {
	out := make([]string, len(lines))
	for i, line := range lines {
		out[i] = style.Render(line)
	}
	return out
}

// set wraps text to limit columns and renders every line in one style.
func set(style lipgloss.Style, text string, limit int) []string {
	return each(style, wrap(text, limit))
}

// wrapStyled wraps a line that is already styled. It is for short labels on a page narrower
// than they are; text of any length is wrapped before it is styled, with set.
func wrapStyled(line string, limit int) []string {
	if width(line) <= limit {
		return []string{line}
	}
	return strings.Split(ansi.Wrap(line, max(limit, 1), ""), "\n")
}

// flow sets items on lines of at most limit columns with sep between neighbours on a line.
// An item wider than a line gets a line to itself, so callers wrap those first.
func flow(items []string, sep string, limit int) []string {
	var lines []string
	line := ""
	for _, item := range items {
		switch {
		case line == "":
			line = item
		case width(line)+width(sep)+width(item) <= limit:
			line += sep + item
		default:
			lines = append(lines, line)
			line = item
		}
	}
	if line != "" {
		lines = append(lines, line)
	}
	return lines
}

// beside sets two blocks of lines next to each other, the left one in a column of leftWidth.
func beside(left []string, leftWidth int, right []string) []string {
	out := make([]string, max(len(left), len(right)))
	for i := range out {
		l, r := "", ""
		if i < len(left) {
			l = left[i]
		}
		if i < len(right) {
			r = right[i]
		}
		if r == "" {
			out[i] = l
			continue
		}
		out[i] = pad(l, leftWidth) + r
	}
	return out
}

// indent puts n spaces in front of every line that has something on it.
func indent(lines []string, n int) []string {
	out := make([]string, len(lines))
	for i, line := range lines {
		if line != "" {
			line = strings.Repeat(" ", n) + line
		}
		out[i] = line
	}
	return out
}

// address sets a URL as a link in at most limit columns. One too long for a line is cut after
// a slash where it can be, and every piece still leads to the whole address where the terminal
// follows links. shown is what is written: the address itself, or less of it.
func address(s theme.Styles, url, shown string, limit int) []string {
	limit = max(limit, 1)
	var lines []string
	for rest := shown; rest != ""; {
		line := rest
		if width(rest) > limit {
			line = chop(rest, limit)[0]
			if slash := strings.LastIndex(line, "/"); slash > len(line)/2 {
				line = line[:slash+1]
			}
		}
		rest = rest[len(line):]
		lines = append(lines, s.Href(url, s.Link.Render(line)))
	}
	return lines
}
