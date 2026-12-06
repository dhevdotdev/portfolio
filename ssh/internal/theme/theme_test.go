package theme

import (
	"io"
	"strings"
	"testing"

	"github.com/charmbracelet/lipgloss"
	"github.com/muesli/termenv"
)

func styles(profile termenv.Profile) Styles {
	r := lipgloss.NewRenderer(io.Discard)
	r.SetColorProfile(profile)
	return NewStyles(r)
}

func TestAColourlessTerminalGetsPlainText(t *testing.T) {
	s := styles(termenv.Ascii)
	got := s.Strong.Render("Name") + s.Now.Render("█") + " " + s.Href("https://example.dev", "example.dev")
	if got != "Name█ example.dev" {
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
	// 256 colours: the chosen stand-ins, and no background laid behind the text.
	s := styles(termenv.ANSI256)
	if got, want := s.Now.Render("now")+s.Hairline.Render("─"), "\x1b[38;5;216mnow\x1b[0m\x1b[38;5;237m─\x1b[0m"; got != want {
		t.Errorf("256 colours:\n got %q\nwant %q", got, want)
	}

	// 16 colours: white text, not the blue and magenta the nearest-match rule picks.
	s = styles(termenv.ANSI)
	if got, want := s.Strong.Render("Name")+s.Prose.Render("prose"), "\x1b[1;97mName\x1b[0m\x1b[37mprose\x1b[0m"; got != want {
		t.Errorf("16 colours:\n got %q\nwant %q", got, want)
	}
}

func TestNothingIsLaidBehindTheText(t *testing.T) {
	s := styles(termenv.TrueColor)
	for _, style := range []lipgloss.Style{s.Strong, s.Text, s.Prose, s.Quiet, s.Recede, s.Mark, s.Hairline, s.Border, s.Now, s.Live, s.Link, s.Kept} {
		if _, none := style.GetBackground().(lipgloss.NoColor); !none {
			t.Errorf("a style sets a background: %q", style.Render("x"))
		}
	}
}
