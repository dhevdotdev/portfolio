package tui

import (
	"io"
	"strings"
	"testing"
	"time"

	tea "github.com/charmbracelet/bubbletea"
	"github.com/charmbracelet/lipgloss"
	"github.com/charmbracelet/x/ansi"
	"github.com/muesli/termenv"

	"portfolio-ssh/internal/data"
	"portfolio-ssh/internal/data/datatest"
	"portfolio-ssh/internal/tui/views"
)

var fixedNow = time.Date(2026, time.December, 6, 6, 30, 0, 0, time.UTC)

func newModel(p *data.Portfolio, width, height int, profile termenv.Profile) Model {
	r := lipgloss.NewRenderer(io.Discard)
	r.SetColorProfile(profile)
	m := NewModel(p, width, height, r)
	m.now = func() time.Time { return fixedNow }
	m.resize(width, height)
	return m
}

// typed returns the model once the name has finished typing.
func typed(m Model) Model {
	m.typed = views.NameBeats(m.portfolio.Identity.Name)
	return m
}

func press(m Model, keys ...string) Model {
	for _, key := range keys {
		msg := tea.KeyMsg{Type: tea.KeyRunes, Runes: []rune(key)}
		switch key {
		case "tab":
			msg = tea.KeyMsg{Type: tea.KeyTab}
		case "shift+tab":
			msg = tea.KeyMsg{Type: tea.KeyShiftTab}
		case "esc":
			msg = tea.KeyMsg{Type: tea.KeyEsc}
		case "down":
			msg = tea.KeyMsg{Type: tea.KeyDown}
		case "pgdown":
			msg = tea.KeyMsg{Type: tea.KeyPgDown}
		case " ":
			msg = tea.KeyMsg{Type: tea.KeySpace}
		}
		next, _ := m.Update(msg)
		m = next.(Model)
	}
	return m
}

func screen(m Model) []string {
	return strings.Split(ansi.Strip(m.View()), "\n")
}

func TestEveryScreenSizeGetsAFrameThatFitsIt(t *testing.T) {
	for name, p := range map[string]*data.Portfolio{"fixture": datatest.Portfolio(), "empty": {}} {
		for _, profile := range []termenv.Profile{termenv.Ascii, termenv.TrueColor} {
			for width := 1; width <= 200; width += 3 {
				for _, height := range []int{1, 2, 5, 7, 8, 12, 20, 24, 40, 60} {
					m := typed(newModel(p, width, height, profile))
					// The top of the page, the middle of it, its end, and the help.
					for _, keys := range [][]string{nil, {"2"}, {" ", " "}, {"G"}, {"?"}} {
						view := press(m, keys...).View()
						lines := strings.Split(view, "\n")
						if len(lines) > height {
							t.Fatalf("%s %dx%d after %v: %d rows", name, width, height, keys, len(lines))
						}
						for i, line := range lines {
							got := ansi.StringWidth(line)
							// With colour every row is filled to the edge, so the page colour covers the screen.
							if got > width || profile != termenv.Ascii && got != width {
								t.Fatalf("%s %dx%d after %v: row %d is %d columns: %q", name, width, height, keys, i, got, ansi.Strip(line))
							}
						}
						if profile != termenv.Ascii && len(lines) != height {
							t.Fatalf("%s %dx%d after %v: %d rows, want the whole screen painted", name, width, height, keys, len(lines))
						}
					}
				}
			}
		}
	}
}

func TestTheFirstScreenIsTheHeroAlone(t *testing.T) {
	for _, size := range [][2]int{{80, 24}, {120, 40}, {60, 20}} {
		m := typed(newModel(datatest.Portfolio(), size[0], size[1], termenv.Ascii))
		all := strings.Join(screen(m), "\n")
		if !strings.Contains(all, "█▀▀▀▄ █") || !strings.Contains(all, "This site also runs in your browser.") {
			t.Errorf("%dx%d: the first screen should hold the large name and the whole hero:\n%s", size[0], size[1], all)
		}
		// The first heading is below the fold: nothing of About's text shows.
		if strings.Contains(all, "I’ve built across the stack") {
			t.Errorf("%dx%d: About should start below the first screen:\n%s", size[0], size[1], all)
		}
		if m.current() != -1 {
			t.Errorf("%dx%d: no section is being read on the hero, got %d", size[0], size[1], m.current())
		}
	}
}

func TestNumberKeysGoToSections(t *testing.T) {
	m := typed(newModel(datatest.Portfolio(), 80, 24, termenv.Ascii))
	for i, label := range []string{"About", "Work", "Education", "Notable", "Stack", "Contact"} {
		at := press(m, string(rune('1'+i)))
		if at.current() != i {
			t.Errorf("%d: reading section %d", i+1, at.current())
		}
		rows := screen(at)
		// The bar's rule is heavy under the section, and the heading is the first row under it
		// unless the page ends before it can get there.
		if !strings.Contains(rows[1], "━") {
			t.Errorf("%d: the bar does not mark %s: %q", i+1, label, rows[1])
		}
		if at.top == at.starts[i] && strings.TrimSpace(rows[2]) != label {
			t.Errorf("%d: first row is %q, want the heading %q", i+1, rows[2], label)
		}
	}
	if at := press(m, "9"); at.top != 0 || at.current() != -1 {
		t.Errorf("a number with no section should do nothing")
	}
}

func TestTabWalksTheSectionsAndComesBackToTheTop(t *testing.T) {
	m := typed(newModel(datatest.Portfolio(), 80, 24, termenv.Ascii))
	var walk []int
	for range 7 {
		m = press(m, "tab")
		walk = append(walk, m.current())
	}
	want := []int{0, 1, 2, 3, 4, 5, -1}
	for i := range want {
		if walk[i] != want[i] {
			t.Fatalf("tab walked %v, want %v", walk, want)
		}
	}
	if m.top != 0 {
		t.Errorf("after the last section tab should return to the top, at line %d", m.top)
	}
	if back := press(m, "shift+tab"); back.current() != 5 {
		t.Errorf("shift+tab from the hero should go to the last section, got %d", back.current())
	}
	if back := press(m, "tab", "tab", "shift+tab"); back.current() != 0 {
		t.Errorf("shift+tab should step back one section, got %d", back.current())
	}
}

func TestScrollingStaysInsideThePage(t *testing.T) {
	m := typed(newModel(datatest.Portfolio(), 80, 24, termenv.Ascii))
	if up := press(m, "k", "k", "b", "u"); up.top != 0 {
		t.Errorf("scrolling up from the top moved to line %d", up.top)
	}
	end := press(m, "G")
	if end.top != end.last() || end.current() != 5 {
		t.Errorf("G: line %d of %d, reading %d", end.top, end.last(), end.current())
	}
	if past := press(end, "j", " ", "d", "pgdown"); past.top != end.top {
		t.Errorf("scrolling down from the end moved to line %d", past.top)
	}
	rows := screen(end)
	if got := rows[len(rows)-1]; !strings.HasSuffix(got, "end") {
		t.Errorf("footer at the end = %q", got)
	}
	if top := press(end, "g"); top.top != 0 || !strings.HasSuffix(screen(top)[23], "top") {
		t.Errorf("g should return to the top")
	}
	// A line down from a section a key went to, and where the screen is decides again.
	if moved := press(m, "6", "k", "k", "k", "k", "k", "k", "k", "k", "k", "k", "k", "k"); moved.reading != -1 {
		t.Errorf("scrolling should let go of the section a key went to")
	}
}

func TestHelpOpensOverThePageAndKeepsItsPlace(t *testing.T) {
	m := press(typed(newModel(datatest.Portfolio(), 80, 24, termenv.Ascii)), "3")
	help := press(m, "?")
	all := strings.Join(screen(help), "\n")
	for _, want := range []string{"Keys", "tab  shift+tab   next, previous section", "? back to the page"} {
		if !strings.Contains(all, want) {
			t.Errorf("help is missing %q:\n%s", want, all)
		}
	}
	if moved := press(help, "j", "G", "1", "tab"); moved.top != m.top || moved.current() != m.current() {
		t.Errorf("keys should not move the page under the help")
	}
	for _, key := range []string{"?", "esc"} {
		if back := press(help, key); back.helping || back.top != m.top {
			t.Errorf("%s should close the help where the page was", key)
		}
	}
}

func TestHelpScrollsOnAScreenTooShortForIt(t *testing.T) {
	m := press(typed(newModel(datatest.Portfolio(), 40, 10, termenv.Ascii)), "2")
	help := press(m, "?")
	first := strings.Join(screen(help), "\n")
	if !strings.Contains(first, "Keys") || strings.Contains(first, "quit\n") || !strings.HasSuffix(first, "top") {
		t.Fatalf("a 10-row screen should show the start of the help and say there is more:\n%s", first)
	}
	end := press(help, "G")
	last := strings.Join(screen(end), "\n")
	if !strings.Contains(last, "anywhere else in it.") || !strings.HasSuffix(last, "end") {
		t.Errorf("G should reach the end of the help:\n%s", last)
	}
	if end.top != m.top {
		t.Errorf("scrolling the help moved the page under it")
	}
	// Opening it again starts from its top.
	if again := press(end, "?", "?"); again.helpTop != 0 {
		t.Errorf("the help should open at its top, not at line %d", again.helpTop)
	}
}

func TestQuitKeys(t *testing.T) {
	m := newModel(datatest.Portfolio(), 80, 24, termenv.Ascii)
	for _, msg := range []tea.KeyMsg{{Type: tea.KeyRunes, Runes: []rune("q")}, {Type: tea.KeyCtrlC}} {
		_, cmd := m.Update(msg)
		if cmd == nil {
			t.Fatalf("%s should quit", msg)
		}
		if _, ok := cmd().(tea.QuitMsg); !ok {
			t.Fatalf("%s should quit", msg)
		}
	}
	// Quitting works from the help too.
	if _, cmd := press(m, "?").Update(tea.KeyMsg{Type: tea.KeyRunes, Runes: []rune("q")}); cmd == nil {
		t.Fatalf("q should quit from the help")
	}
}

func TestTheNameTypesInThenTheCursorBlinks(t *testing.T) {
	m := newModel(datatest.Portfolio(), 40, 24, termenv.Ascii)
	if m.Init() == nil {
		t.Fatal("the app should start the typing")
	}
	beats := views.NameBeats(m.portfolio.Identity.Name)
	hero := func(m Model) string { return strings.Join(screen(m)[2:12], "\n") }
	if got := hero(m); strings.Contains(got, "D") || !strings.Contains(got, "█") {
		t.Fatalf("before typing, only the cursor shows:\n%s", got)
	}
	rows := len(screen(m))
	for beat := 1; beat <= beats; beat++ {
		next, cmd := m.Update(tickMsg{})
		m = next.(Model)
		if cmd == nil || m.typed != beat {
			t.Fatalf("beat %d: typed %d, next tick %v", beat, m.typed, cmd != nil)
		}
		if len(screen(m)) != rows {
			t.Fatalf("beat %d changed the number of rows", beat)
		}
	}
	if got := hero(m); !strings.Contains(got, "Dhev\n") || !strings.Contains(got, "Sabharish█") {
		t.Fatalf("after typing:\n%s", got)
	}
	// From here each tick is half a blink, for as long as the session lasts.
	for i, want := range []string{"Sabharish\n", "Sabharish█", "Sabharish\n"} {
		next, cmd := m.Update(tickMsg{})
		m = next.(Model)
		if cmd == nil || m.typed != beats || !strings.Contains(hero(m), want) {
			t.Fatalf("blink %d: want %q in\n%s", i, want, hero(m))
		}
	}
}

func TestResizingKeepsTheSectionBeingRead(t *testing.T) {
	m := press(typed(newModel(datatest.Portfolio(), 120, 40, termenv.Ascii)), "4")
	next, _ := m.Update(tea.WindowSizeMsg{Width: 60, Height: 20})
	small := next.(Model)
	if small.current() != 3 || small.top != min(small.starts[3], small.last()) {
		t.Errorf("after a resize: reading %d at line %d, want Notable at %d", small.current(), small.top, small.starts[3])
	}
	// A size of nothing, which a terminal can report while it is being dragged, is ignored.
	next, _ = small.Update(tea.WindowSizeMsg{})
	if got := next.(Model); got.View() != "" || got.top != small.top {
		t.Errorf("a screen of no size should draw nothing and lose nothing")
	}
}

func TestTheIndexStandsBesideThePageOnAWideScreen(t *testing.T) {
	m := press(typed(newModel(datatest.Portfolio(), 120, 40, termenv.Ascii)), "2")
	rows := screen(m)
	if !strings.Contains(rows[2], "▌ Work         2") || !strings.Contains(rows[1], "  About") {
		t.Errorf("the index should mark Work beside the page:\n%s", strings.Join(rows[:8], "\n"))
	}
	if !strings.Contains(rows[1], "Work") || strings.Contains(strings.Join(rows[:2], ""), "━") {
		t.Errorf("a wide screen has no bar across the top:\n%s", strings.Join(rows[:3], "\n"))
	}
	narrow := screen(press(typed(newModel(datatest.Portfolio(), 95, 40, termenv.Ascii)), "2"))
	if !strings.HasPrefix(strings.TrimSpace(narrow[0]), "About  Work  Education") || !strings.Contains(narrow[1], "━━━━") {
		t.Errorf("under %d columns the index is a bar across the top:\n%s", wideFrom, strings.Join(narrow[:3], "\n"))
	}
}
