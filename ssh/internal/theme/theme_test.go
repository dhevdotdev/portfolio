package theme

import (
	"io"
	"strings"
	"testing"

	"github.com/charmbracelet/lipgloss"
	"github.com/charmbracelet/x/ansi"
	"github.com/muesli/termenv"
)

func styles(profile termenv.Profile) Styles {
	r := lipgloss.NewRenderer(io.Discard)
	r.SetColorProfile(profile)
	return NewStyles(r)
}

func TestPaintFillsEveryLineAndKeepsThePageColoursAfterEachStyle(t *testing.T) {
	s := styles(termenv.TrueColor)
	lines := []string{s.Strong.Render("Name") + " and " + s.Now.Render("now"), "", "plain"}
	painted := strings.Split(s.Paint(lines, 20), "\n")
	if len(painted) != len(lines) {
		t.Fatalf("%d lines, want %d", len(painted), len(lines))
	}
	// An empty line is the page colours, the fill and a reset: the text colour on the base colour.
	page := strings.TrimSuffix(painted[1], strings.Repeat(" ", 20)+reset)
	if !strings.HasPrefix(page, "\x1b[38;2;") || !strings.HasSuffix(page, ";48;2;30;30;46m") {
		t.Fatalf("page colours = %q, want a text colour on #1e1e2e", page)
	}
	for i, line := range painted {
		if got := ansi.StringWidth(line); got != 20 {
			t.Errorf("line %d is %d columns, want 20", i, got)
		}
		if !strings.HasPrefix(line, page) || !strings.HasSuffix(line, reset) {
			t.Errorf("line %d should open with the page colours and close with a reset: %q", i, line)
		}
		// Every reset but the last hands back to the page colours, so no cell shows the terminal's own.
		inner := strings.TrimSuffix(line, reset)
		if strings.Count(inner, reset) != strings.Count(inner, reset+page) {
			t.Errorf("line %d has a reset that is not followed by the page colours: %q", i, line)
		}
	}
	if got := ansi.Strip(painted[0]); got != "Name and now"+strings.Repeat(" ", 8) {
		t.Errorf("text changed: %q", got)
	}
}

func TestAColourlessTerminalGetsPlainText(t *testing.T) {
	s := styles(termenv.Ascii)
	lines := []string{s.Strong.Render("Name") + s.Now.Render("█"), s.Href("https://example.dev", "example.dev")}
	if got := s.Paint(lines, 40); got != "Name█\nexample.dev" {
		t.Fatalf("got %q, want the text alone", got)
	}
}

func TestHrefTakesNoRoomOnScreen(t *testing.T) {
	s := styles(termenv.TrueColor)
	link := s.Href("https://example.dev/a/long/path", s.Link.Render("example.dev"))
	if got := lipgloss.Width(link); got != len("example.dev") {
		t.Fatalf("link is %d columns wide, want %d", got, len("example.dev"))
	}
	if !strings.Contains(link, "\x1b]8;;https://example.dev/a/long/path\x1b\\") {
		t.Fatalf("link does not carry its address: %q", link)
	}
}

func TestTerminalsWithFewerColoursGetTheChosenStandIns(t *testing.T) {
	// 256 colours: light lavender text on the dark grey nearest the page colour, not near black.
	s := styles(termenv.ANSI256)
	got := s.Paint([]string{s.Now.Render("now") + s.Hairline.Render("─")}, 5)
	want := "\x1b[38;5;189;48;5;234m" + "\x1b[38;5;216mnow\x1b[0m" + "\x1b[38;5;189;48;5;234m" + "\x1b[38;5;237m─\x1b[0m" + "\x1b[38;5;189;48;5;234m" + " " + "\x1b[0m"
	if got != want {
		t.Errorf("256 colours:\n got %q\nwant %q", got, want)
	}

	// 16 colours: white text on black, not the blue and magenta the nearest-match rule picks.
	s = styles(termenv.ANSI)
	got = s.Paint([]string{s.Strong.Render("Name") + s.Prose.Render("prose")}, 9)
	want = "\x1b[97;40m" + "\x1b[1;97mName\x1b[0m" + "\x1b[97;40m" + "\x1b[37mprose\x1b[0m" + "\x1b[97;40m" + "\x1b[0m"
	if got != want {
		t.Errorf("16 colours:\n got %q\nwant %q", got, want)
	}
}
