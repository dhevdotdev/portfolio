package views

import (
	"io"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/charmbracelet/lipgloss"
	"github.com/charmbracelet/x/ansi"
	"github.com/muesli/termenv"

	"portfolio-ssh/internal/data"
	"portfolio-ssh/internal/data/datatest"
	"portfolio-ssh/internal/theme"
)

var now = time.Date(2026, time.December, 6, 6, 30, 0, 0, time.UTC)

func styles(profile termenv.Profile) theme.Styles {
	r := lipgloss.NewRenderer(io.Discard)
	r.SetColorProfile(profile)
	return theme.NewStyles(r)
}

// plain draws in a terminal with no colour, where what is left is what the glyphs say.
var plain = styles(termenv.Ascii)

func typedAll(p *data.Portfolio) HeroState {
	return HeroState{Typed: NameBeats(p.Identity.Name), CursorOn: true, Now: now}
}

func section(t *testing.T, sections []Section, label string) string {
	t.Helper()
	for _, s := range sections {
		if s.Label == label {
			return strings.ReplaceAll(strings.Join(s.Lines, "\n"), nbsp, " ")
		}
	}
	t.Fatalf("no section %q", label)
	return ""
}

// portfolios are the fixture and, when the tests run in the repository, the real content.
func portfolios(t *testing.T) map[string]*data.Portfolio {
	t.Helper()
	all := map[string]*data.Portfolio{"fixture": datatest.Portfolio(), "empty": {}}
	if _, err := os.Stat("../../../../data/identity.json"); err == nil {
		t.Setenv("DATA_PATH", "../../../../data")
		real, err := data.Load()
		if err != nil {
			t.Fatalf("loading data/: %v", err)
		}
		all["data/"] = real
	}
	return all
}

func TestNothingIsWiderThanThePage(t *testing.T) {
	for name, p := range portfolios(t) {
		for _, s := range []theme.Styles{plain, styles(termenv.TrueColor)} {
			// Below 20 columns the app cuts rows to the screen instead; see the model's tests.
			for limit := 20; limit <= 130; limit++ {
				for _, sec := range Sections(p, limit, now, s) {
					for i, line := range sec.Lines {
						if got := ansi.StringWidth(line); got > limit {
							t.Fatalf("%s: %s line %d is %d columns at a page of %d: %q", name, sec.Label, i, got, limit, ansi.Strip(line))
						}
					}
				}
				for _, height := range []int{1, 6, 13, 14, 17, 21, 37, 60} {
					for i, line := range Hero(p.Identity, limit, height, typedAll(p), s) {
						if got := ansi.StringWidth(line); got > limit {
							t.Fatalf("%s: hero line %d is %d columns at a page of %d: %q", name, i, got, limit, ansi.Strip(line))
						}
					}
				}
				for _, line := range Help(limit, s) {
					if got := ansi.StringWidth(line); got > limit {
						t.Fatalf("help is %d columns at a page of %d: %q", got, limit, ansi.Strip(line))
					}
				}
			}
		}
	}
}

func TestSectionsComeInThePagesOrderWithItsCounts(t *testing.T) {
	sections := Sections(datatest.Portfolio(), 76, now, plain)
	want := []struct {
		label string
		count int
	}{{"About", -1}, {"Work", 2}, {"Education", 1}, {"Notable", 2}, {"Stack", 7}, {"Contact", -1}}
	if len(sections) != len(want) {
		t.Fatalf("%d sections, want %d", len(sections), len(want))
	}
	for i, w := range want {
		if sections[i].Label != w.label || sections[i].Count != w.count {
			t.Errorf("section %d is %s (%d), want %s (%d)", i, sections[i].Label, sections[i].Count, w.label, w.count)
		}
		if got := ansi.Strip(sections[i].Lines[1]); got != w.label {
			t.Errorf("section %d: second line is %q, want its heading", i, got)
		}
	}
}

func TestHeroFillsTheScreenAndEndsWithTheCue(t *testing.T) {
	p := datatest.Portfolio()
	lines := Hero(p.Identity, 76, 21, typedAll(p), plain)
	if len(lines) != 21 {
		t.Fatalf("hero is %d rows on a screen of 21", len(lines))
	}
	if lines[20] != "↓ About" {
		t.Errorf("last row is %q, want the cue", lines[20])
	}
	all := strings.ReplaceAll(strings.Join(lines, "\n"), nbsp, " ")
	for _, want := range []string{
		"Backend systems, infrastructure, and the\noccasional 2am dotfile rewrite.",
		"Fullstack developer / Chennai, India / 12:00 pm there now",
		"https://example.dev   https://example.dev/resume.pdf   hi@example.dev",
		"This site also runs in your browser.",
	} {
		if !strings.Contains(all, want) {
			t.Errorf("hero is missing %q:\n%s", want, all)
		}
	}
}

func TestHeroGrowsOnAScreenTooShortForIt(t *testing.T) {
	p := datatest.Portfolio()
	lines := Hero(p.Identity, 76, 6, typedAll(p), plain)
	if len(lines) <= 6 {
		t.Fatalf("hero is %d rows; on a 6-row screen it should run past it", len(lines))
	}
	if got := lines[len(lines)-1]; got == "↓ About" {
		t.Errorf("a hero taller than the screen should not end with the cue")
	}
	if lines[0] != "Dhev" || lines[1] != "Sabharish█" {
		t.Errorf("a short screen sets the name as text, got %q and %q", lines[0], lines[1])
	}
}

func TestTheNameIsSetLargeWhereItFits(t *testing.T) {
	p := datatest.Portfolio()
	large := Hero(p.Identity, 56, 17, typedAll(p), plain)
	want := []string{
		"█▀▀▀▄ █                ",
		"█   █ █▄▀▀▄ ▄▀▀▀▄ █   █",
		"█   █ █   █ █▀▀▀▀ ▀▄ ▄▀",
		"▀▀▀▀  ▀   ▀  ▀▀▀    ▀  ",
	}
	for i, row := range want {
		if large[i] != row {
			t.Fatalf("row %d of the name is %q, want %q", i, large[i], row)
		}
	}
	// The cursor stands one column after the last letter of the second line.
	if got, want := ansi.StringWidth(large[4]), faceWidth("Sabharish")+2; got != want {
		t.Errorf("second line with its cursor is %d columns, want %d", got, want)
	}

	narrow := Hero(p.Identity, 40, 17, typedAll(p), plain)
	if narrow[0] != "Dhev" && !strings.Contains(strings.Join(narrow, "\n"), "\nDhev\nSabharish█") {
		t.Errorf("a page too narrow for the large name should set it as text:\n%s", strings.Join(narrow, "\n"))
	}

	other := p.Identity
	other.Name = "Quinn Zed"
	if got := strings.Join(Hero(other, 76, 21, HeroState{Typed: 99, CursorOn: true, Now: now}, plain), "\n"); !strings.Contains(got, "Quinn\nZed█") {
		t.Errorf("a name with letters the face lacks should be set as text:\n%s", got)
	}
}

func TestTheNameTypesInWithoutMovingAnything(t *testing.T) {
	p := datatest.Portfolio()
	beats := NameBeats(p.Identity.Name)
	if beats != len("Dhev")+1+len("Sabharish") {
		t.Fatalf("beats = %d", beats)
	}
	for _, limit := range []int{40, 76} {
		done := Hero(p.Identity, limit, 21, typedAll(p), plain)
		for typed := 0; typed <= beats; typed++ {
			lines := Hero(p.Identity, limit, 21, HeroState{Typed: typed, CursorOn: true, Now: now}, plain)
			if len(lines) != len(done) {
				t.Fatalf("at %d columns the hero is %d rows after %d beats and %d when typed", limit, len(lines), typed, len(done))
			}
			if !strings.Contains(strings.Join(lines, ""), "█") {
				t.Fatalf("no cursor after %d beats", typed)
			}
		}
	}

	at := func(typed int) (string, string) {
		lines := Hero(p.Identity, 40, 6, HeroState{Typed: typed, CursorOn: false, Now: now}, plain)
		return lines[0], lines[1]
	}
	for _, c := range []struct {
		typed       int
		first, last string
	}{
		{0, "█", ""},
		{2, "Dh█", ""},
		{4, "Dhev█", ""}, // the beat of the line break: the cursor waits after the first name
		{5, "Dhev", "█"},
		{7, "Dhev", "Sa█"},
		{14, "Dhev", "Sabharish"}, // typed, and the blink is off
	} {
		if first, last := at(c.typed); first != c.first || last != c.last {
			t.Errorf("after %d beats: %q / %q, want %q / %q", c.typed, first, last, c.first, c.last)
		}
	}
}

func TestAboutKeepsThePersonalLinksAndContactDoesNot(t *testing.T) {
	sections := Sections(datatest.Portfolio(), 76, now, plain)
	about, contact := section(t, sections, "About"), section(t, sections, "Contact")
	for _, want := range []string{
		"art films    https://trakt.tv/users/example",
		"anime        https://anilist.co/user/example/",
		"reading      https://hardcover.app/@example",
		// No word in the text names this one, so it goes by its label.
		"Letterboxd   https://letterboxd.com/example",
	} {
		if !strings.Contains(about, want) {
			t.Errorf("About is missing %q:\n%s", want, about)
		}
	}
	for _, personal := range []string{"trakt", "anilist", "hardcover", "letterboxd"} {
		if strings.Contains(contact, personal) {
			t.Errorf("Contact shows a personal link (%s):\n%s", personal, contact)
		}
	}
	for _, want := range []string{"hi@example.dev", "GitHub  https://github.com/example", "Resume  https://example.dev/resume.pdf"} {
		if !strings.Contains(contact, want) {
			t.Errorf("Contact is missing %q:\n%s", want, contact)
		}
	}
}

func TestPastimesAreMarkedWhereTheTextNamesThem(t *testing.T) {
	colour := styles(termenv.TrueColor)
	sections := Sections(datatest.Portfolio(), 76, now, colour)
	var about string
	for _, s := range sections {
		if s.Label == "About" {
			about = strings.Join(s.Lines, "\n")
		}
	}
	// Mauve and underlined: once in the sentence and once in the list under it.
	for _, words := range []string{"art films", "anime", "reading"} {
		marked := colour.Kept.Render(words)
		if !strings.HasPrefix(marked, "\x1b[4;38;2;") {
			t.Fatalf("the kept style should underline and colour: %q", marked)
		}
		if got := strings.Count(strings.ReplaceAll(about, nbsp, " "), marked); got != 2 {
			t.Errorf("%q is marked %d times, want 2", words, got)
		}
	}
}

func TestWorkShowsRolesAndNeverSaysPromoted(t *testing.T) {
	work := section(t, Sections(datatest.Portfolio(), 76, now, plain), "Work")
	for _, want := range []string{
		"2020 to now, to scale",
		"Jun 2024 – Present      Now Co",
		"Chennai                 Platform Team",
		"SDE II   Aug 2026 – Present",
		"SDE I    Jun 2024 – Jul 2026",
		"TypeScript. It’s",
		"Stack  TypeScript, Go, AWS",
		"Jun 2023 – Aug 2023     Summer Co",
		"Bangalore               Intern",
		"Stack  React",
	} {
		if !strings.Contains(work, want) {
			t.Errorf("Work is missing %q:\n%s", want, work)
		}
	}
	for _, banned := range []string{"Promoted", "promoted", "Joined"} {
		if strings.Contains(work, banned) {
			t.Errorf("Work says %q", banned)
		}
	}
}

// bar finds the chart row that starts with label and returns the columns its bar covers.
func bar(t *testing.T, work, label string) (from, to int, row string) {
	t.Helper()
	for _, line := range strings.Split(work, "\n") {
		if !strings.HasPrefix(strings.TrimSpace(line), label) {
			continue
		}
		cells := []rune(line)
		from, to = -1, -1
		for i, r := range cells {
			if strings.ContainsRune("━╺╸─╌┈", r) {
				if from < 0 {
					from = i
				}
				to = i
			}
		}
		if from >= 0 {
			return from, to, line
		}
	}
	t.Fatalf("no chart row for %q in:\n%s", label, work)
	return 0, 0, ""
}

func TestChartIsToScaleAndHandsOverBetweenRoles(t *testing.T) {
	work := section(t, Sections(datatest.Portfolio(), 84, now, plain), "Work")
	lines := strings.Split(work, "\n")
	axis := lines[5]
	if !strings.HasSuffix(axis, " now") || !strings.Contains(axis, "2020") || !strings.Contains(axis, "2026") {
		t.Fatalf("axis = %q", axis)
	}
	edge := len([]rune(axis)) - 1

	_, degreeEnd, degree := bar(t, work, "B.E. Computing")
	jobFrom, jobTo, _ := bar(t, work, "Now Co")
	firstFrom, firstTo, first := bar(t, work, "SDE I ")
	secondFrom, secondTo, second := bar(t, work, "SDE II")
	summerFrom, summerTo, _ := bar(t, work, "Summer Co")

	// Open spans run to the last column before the edge, which is now.
	if jobTo != edge-1 || secondTo != edge-1 {
		t.Errorf("open spans end at %d and %d, want %d", jobTo, secondTo, edge-1)
	}
	// The first role starts with the job and hands over to the second with no gap and no
	// overlap: in the next column, or in the same one where the change falls mid-column.
	meet := secondFrom - firstTo
	shared := meet == 0 && []rune(first)[firstTo] == '╸' && []rune(second)[secondFrom] == '╺'
	if firstFrom != jobFrom || !(meet == 1 || shared) {
		t.Errorf("roles: first %d to %d, second from %d, job from %d\n%s\n%s", firstFrom, firstTo, secondFrom, jobFrom, first, second)
	}
	// Three months of a seven-year axis is two or three columns, well short of a year.
	if n := summerTo - summerFrom + 1; n < 2 || n > 3 {
		t.Errorf("the summer job is %d columns wide", n)
	}
	// The degree ends in a year with no month, so its end thins and breaks up at the 2025 rule.
	if !strings.Contains(degree, "━─") || !strings.Contains(degree, "╌") || !strings.HasSuffix(strings.TrimRight(string([]rune(degree)[:degreeEnd+1]), " "), "┈") {
		t.Errorf("the degree should fade out at its end: %q", degree)
	}
	if got := string([]rune(degree)[degreeEnd+1]); got != "│" {
		t.Errorf("the degree should end at the rule for 2025, found %q after it: %q", got, degree)
	}
}

func TestChartStacksItsLabelsOnANarrowPage(t *testing.T) {
	work := section(t, Sections(datatest.Portfolio(), 56, now, plain), "Work")
	if !strings.Contains(work, "Now Co                                Jun 2024 – Present\n│") {
		t.Errorf("on a narrow page a span's name and dates sit above its bar:\n%s", work)
	}
}

func TestNotableBreaksALongAddressAtASlash(t *testing.T) {
	notable := section(t, Sections(datatest.Portfolio(), 76, now, plain), "Notable")
	want := "https://journal.example.org/articles/10.1186/\n" + strings.Repeat(" ", whenWidth+gapWidth) + "s13638-024-02397-3/with/a/long/path/to/read"
	if !strings.Contains(notable, want) {
		t.Errorf("want the address broken after a slash:\n%s", notable)
	}
	if !strings.Contains(notable, "Publication             A paper with a fairly long title about a model") || !strings.Contains(notable, "Award                   Employee of the Quarter") {
		t.Errorf("records should lead with their kind:\n%s", notable)
	}
}

func TestTheIndexMarksTheSectionBeingReadWithoutColour(t *testing.T) {
	sections := Sections(datatest.Portfolio(), 76, now, plain)
	rail := Rail(sections, 1, plain)
	if rail[0] != "  About         " || rail[1] != "▌ Work         2" || rail[4] != "  Stack        7" {
		t.Errorf("rail = %q", rail)
	}
	bar := Bar(sections, 1, 76, plain)
	if bar[0] != "About  Work  Education  Notable  Stack  Contact" {
		t.Errorf("bar = %q", bar[0])
	}
	if want := "───────━━━━" + strings.Repeat("─", 76-11); bar[1] != want {
		t.Errorf("rule = %q, want it heavy under Work", bar[1])
	}
	if none := Bar(sections, -1, 76, plain); strings.Contains(none[1], "━") {
		t.Errorf("on the hero no section is marked: %q", none[1])
	}
	tight := Bar(sections, 4, 30, plain)
	if tight[0] != "Stack"+strings.Repeat(" ", 22)+"5/6" {
		t.Errorf("tight bar = %q", tight[0])
	}
}

func TestTypesetAndWrap(t *testing.T) {
	if got := typeset(`I've said "it's fine" ('really')`); got != "I’ve said “it’s fine” (‘really’)" {
		t.Errorf("typeset = %q", got)
	}
	if got := wrap("Jun"+nbsp+"2024 – Present here", 10); len(got) != 3 || got[0] != "Jun"+nbsp+"2024 –" {
		t.Errorf("a date should not break inside: %q", got)
	}
	if got := wrap("abcdefghij", 4); strings.Join(got, "|") != "abcd|efgh|ij" {
		t.Errorf("a word longer than a line should be cut: %q", got)
	}
	if got := wrap("", 10); len(got) != 0 {
		t.Errorf("empty text should give no lines: %q", got)
	}
}

func TestSkillsNamedInAJob(t *testing.T) {
	skills := datatest.Portfolio().Skills
	job := data.ExperienceItem{Role: "Engineer", Description: "Wrote JavaScript, then Go. Going on to React-based tools on AWS."}
	if got := strings.Join(skillsUsedIn(job, skills), ","); got != "JavaScript,Go,React,AWS" {
		// "Java" is not named by "JavaScript", and "Going" does not name Go.
		t.Errorf("skills = %s", got)
	}
}
