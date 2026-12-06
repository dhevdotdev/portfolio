// Package theme holds the colours and text styles of the app. They are the web page's:
// the subset of Catppuccin Mocha named in src/app/globals.css and described in DESIGN.md.
package theme

import (
	"strings"

	"github.com/charmbracelet/lipgloss"
	"github.com/muesli/termenv"
)

/*
 * tone is one colour of the palette as each kind of terminal can show it: the page's own hex
 * where the terminal has 24-bit colour, and a chosen stand-in from the 256 and the 16 colours
 * where it does not. Most terminals say they have 256. Left to the automatic conversion, the
 * page colour there comes out near black, the hairlines mid-grey, and on 16 colours the text
 * blue and magenta.
 */
type tone = lipgloss.CompleteColor

var (
	base     = tone{TrueColor: "#1e1e2e", ANSI256: "234", ANSI: "0"}
	surface0 = tone{TrueColor: "#313244", ANSI256: "237", ANSI: "8"}
	surface1 = tone{TrueColor: "#45475a", ANSI256: "239", ANSI: "8"}
	overlay1 = tone{TrueColor: "#7f849c", ANSI256: "103", ANSI: "8"}
	overlay2 = tone{TrueColor: "#9399b2", ANSI256: "103", ANSI: "7"}
	subtext0 = tone{TrueColor: "#a6adc8", ANSI256: "146", ANSI: "7"}
	subtext1 = tone{TrueColor: "#bac2de", ANSI256: "146", ANSI: "7"}
	text     = tone{TrueColor: "#cdd6f4", ANSI256: "189", ANSI: "15"}
	peach    = tone{TrueColor: "#fab387", ANSI256: "216", ANSI: "3"}
	green    = tone{TrueColor: "#a6e3a1", ANSI256: "151", ANSI: "10"}
	blue     = tone{TrueColor: "#89b4fa", ANSI256: "111", ANSI: "12"}
	mauve    = tone{TrueColor: "#cba6f7", ANSI256: "183", ANSI: "13"}
)

// sequence is the SGR parameters that set a tone as the text colour, or as the background.
func sequence(t tone, profile termenv.Profile, background bool) string {
	value := t.TrueColor
	switch profile {
	case termenv.ANSI256:
		value = t.ANSI256
	case termenv.ANSI:
		value = t.ANSI
	}
	return profile.Color(value).Sequence(background)
}

// Styles names each style by what it is for, as DESIGN.md does. A terminal with no colour
// shows none of them, so nothing here may be the only thing that carries a meaning.
type Styles struct {
	R *lipgloss.Renderer

	// Strong is the name, headings and the titles of things.
	Strong lipgloss.Style
	// Text is the names of things that are not titles.
	Text lipgloss.Style
	// Prose is running text.
	Prose lipgloss.Style
	// Quiet is secondary text: dates, labels, the index.
	Quiet lipgloss.Style
	// Recede is for counts and hints, the least important text that is still read.
	Recede lipgloss.Style
	// Mark is for separators, which are seen and not read.
	Mark lipgloss.Style
	// Hairline draws rules and the chart's year lines. Border draws the heavier rules.
	Hairline lipgloss.Style
	Border   lipgloss.Style
	// Now means "now" and "look here": the cursor, the section being read, a span still open.
	Now lipgloss.Style
	// Live means current: the role held now and its bar.
	Live lipgloss.Style
	// Link is an address that can be followed.
	Link lipgloss.Style
	// Kept marks the personal accounts in About and nothing else.
	Kept lipgloss.Style
}

func NewStyles(r *lipgloss.Renderer) Styles {
	fg := func(t tone) lipgloss.Style { return r.NewStyle().Foreground(t) }
	return Styles{
		R:        r,
		Strong:   fg(text).Bold(true),
		Text:     fg(text),
		Prose:    fg(subtext1),
		Quiet:    fg(subtext0),
		Recede:   fg(overlay2),
		Mark:     fg(overlay1),
		Hairline: fg(surface0),
		Border:   fg(surface1),
		Now:      fg(peach),
		Live:     fg(green),
		Link:     fg(blue),
		Kept:     fg(mauve).Underline(true),
	}
}

// Colourless reports whether the terminal shows no colour or text styles at all.
func (s Styles) Colourless() bool {
	return s.R.ColorProfile() == termenv.Ascii
}

// Href makes shown point at url for terminals that follow links (OSC 8). The others ignore
// it and show the text alone, so shown should still be the address or say where it leads.
func (s Styles) Href(url, shown string) string {
	if s.Colourless() || url == "" {
		return shown
	}
	return "\x1b]8;;" + url + "\x1b\\" + shown + "\x1b]8;;\x1b\\"
}

const reset = "\x1b[0m"

// Paint lays the page colour behind a whole frame, each line filled out to width, so the
// palette keeps its contrast whatever colours the visitor's terminal is set to. Every style
// ends by resetting the terminal's colours, so the page's own are put back after each one.
func (s Styles) Paint(lines []string, width int) string {
	if s.Colourless() {
		return strings.Join(lines, "\n")
	}
	profile := s.R.ColorProfile()
	page := "\x1b[" + sequence(text, profile, false) + ";" + sequence(base, profile, true) + "m"

	var b strings.Builder
	for i, line := range lines {
		if i > 0 {
			b.WriteByte('\n')
		}
		b.WriteString(page)
		b.WriteString(strings.ReplaceAll(line, reset, reset+page))
		if gap := width - lipgloss.Width(line); gap > 0 {
			b.WriteString(strings.Repeat(" ", gap))
		}
		b.WriteString(reset)
	}
	return b.String()
}
