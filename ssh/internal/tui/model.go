// Package tui is the app itself: the hero, then one section to a screen, with an index of the
// sections beside them. It is the web page (src/app/page.tsx) in a terminal, and follows the
// same DESIGN.md. Over SSH every redrawn row crosses the network, so moving between sections
// swaps whole screens instead of scrolling a long page row by row.
package tui

import (
	"strconv"
	"strings"
	"time"

	tea "github.com/charmbracelet/bubbletea"
	"github.com/charmbracelet/lipgloss"
	"github.com/charmbracelet/x/ansi"

	"portfolio-ssh/internal/data"
	"portfolio-ssh/internal/theme"
	"portfolio-ssh/internal/tui/views"
)

const (
	// The name types itself in a letter at a time, then the cursor blinks for good.
	typeFirst = 150 * time.Millisecond
	typeEvery = 50 * time.Millisecond
	blinkHalf = 530 * time.Millisecond

	// wideFrom is the narrowest screen with room for the index beside the page.
	wideFrom = 96
	// pageWidth is the most columns the page is set to, however wide the screen.
	pageWidth = 84
	railGap   = 4
	// chromeFrom is the shortest screen that spends rows on the index and the footer.
	chromeFrom = 8
)

type tickMsg struct{}

func tick(after time.Duration) tea.Cmd {
	return tea.Tick(after, func(time.Time) tea.Msg { return tickMsg{} })
}

// frame is how one screen size is divided up.
type frame struct {
	// wide puts the index beside the page; otherwise it is a bar across the top.
	wide bool
	// chrome is false on a screen too short for anything but the page.
	chrome bool
	// left is the margin before the first column, page the width of the page itself, and
	// rows how many rows of the page show at once.
	left, page, rows int
}

func divide(width, height int) frame {
	f := frame{wide: width >= wideFrom, chrome: height >= chromeFrom, rows: max(height, 1)}
	margin := 2
	if width < 50 {
		margin = 1
	}
	beside := 0
	if f.wide {
		beside = views.RailWidth + railGap
	}
	if !f.chrome {
		f.wide, beside = false, 0
	} else {
		// A row above the page and one below it for the index or air, and the footer.
		f.rows = height - 3
	}
	f.page = min(max(width-2*margin-beside, 1), pageWidth)
	// Centred when the screen is wider than the page needs.
	f.left = max(margin, (width-beside-f.page)/2)
	return f
}

type Model struct {
	portfolio *data.Portfolio
	styles    theme.Styles
	now       func() time.Time

	width, height int
	frame         frame
	// sections are drawn for the current width.
	sections []views.Section
	// page is the section on screen, or -1 for the hero.
	page int

	// top is the first line of the section on screen, and helpTop the first line of the help
	// while that is open. Only a section, or help, longer than the screen scrolls.
	top     int
	helpTop int
	helping bool

	typed    int
	cursorOn bool
}

func NewModel(p *data.Portfolio, width, height int, r *lipgloss.Renderer) Model {
	m := Model{portfolio: p, styles: theme.NewStyles(r), now: time.Now, page: -1, cursorOn: true}
	m.resize(width, height)
	return m
}

func (m Model) Init() tea.Cmd {
	return tick(typeFirst)
}

// resize redraws the sections for a new screen size and keeps the one on screen.
func (m *Model) resize(width, height int) {
	m.width, m.height = width, height
	if width < 1 || height < 1 {
		return
	}
	m.frame = divide(width, height)
	m.sections = views.Sections(m.portfolio, m.frame.page, m.now(), m.styles)
	if m.page >= len(m.sections) {
		m.page = -1
	}
	m.top = min(max(m.top, 0), m.last())
}

func (m Model) heroLines() []string {
	state := views.HeroState{Typed: m.typed, CursorOn: m.cursorOn, Now: m.now()}
	return views.Hero(m.portfolio.Identity, m.frame.page, m.frame.rows, state, m.styles)
}

// lines is the whole of what is on screen: the hero, or one section.
func (m Model) lines() []string {
	if m.page < 0 {
		return m.heroLines()
	}
	// A section has a screen to itself, so the rule that parts it from the one before is left out.
	return m.sections[m.page].Lines[1:]
}

// last is the furthest the section on screen scrolls.
func (m Model) last() int {
	return max(0, len(m.lines())-m.frame.rows)
}

// current is the section on screen, or -1 on the hero.
func (m Model) current() int {
	return m.page
}

// help is the list of keys, drawn for the current width.
func (m Model) help() []string {
	return views.Help(m.frame.page, m.styles)
}

// scrollTo moves whatever is on screen, the section or the help over it, to a line.
func (m *Model) scrollTo(line int) {
	if m.helping {
		m.helpTop = min(max(line, 0), max(0, len(m.help())-m.frame.rows))
		return
	}
	m.top = min(max(line, 0), m.last())
}

// at is the line whatever is on screen is scrolled to, and end the furthest it scrolls.
func (m Model) at() int {
	if m.helping {
		return m.helpTop
	}
	return m.top
}

func (m Model) end() int {
	if m.helping {
		return max(0, len(m.help())-m.frame.rows)
	}
	return m.last()
}

// goTo shows a section from its start, or the hero for -1.
func (m *Model) goTo(section int) {
	if section < -1 || section >= len(m.sections) {
		return
	}
	m.page, m.top = section, 0
}

// step moves to the next section or the previous one. Past either end it goes to the hero.
func (m *Model) step(by int) {
	to := m.page + by
	switch {
	case to >= len(m.sections):
		m.goTo(-1)
	case to < -1:
		m.goTo(len(m.sections) - 1)
	default:
		m.goTo(to)
	}
}

func (m Model) Update(msg tea.Msg) (tea.Model, tea.Cmd) {
	switch msg := msg.(type) {
	case tea.WindowSizeMsg:
		m.resize(msg.Width, msg.Height)
		return m, nil

	case tickMsg:
		if m.typed < views.NameBeats(m.portfolio.Identity.Name) {
			m.typed++
			return m, tick(typeEvery)
		}
		m.cursorOn = !m.cursorOn
		return m, tick(blinkHalf)

	case tea.KeyMsg:
		key := msg.String()
		switch key {
		case "ctrl+c", "q":
			return m, tea.Quit
		case "?":
			m.helping, m.helpTop = !m.helping, 0
			return m, nil
		case "esc":
			m.helping = false
			return m, nil
		}
		// The hero fits its screen, so the keys that go down go on to the first section.
		if !m.helping && m.page < 0 && m.last() == 0 {
			switch key {
			case "j", "down", " ", "f", "pgdown", "d", "ctrl+d", "enter":
				m.goTo(0)
				return m, nil
			}
		}
		page := max(1, m.frame.rows-2)
		switch key {
		case "j", "down":
			m.scrollTo(m.at() + 1)
		case "k", "up":
			m.scrollTo(m.at() - 1)
		case " ", "f", "pgdown":
			m.scrollTo(m.at() + page)
		case "b", "pgup":
			m.scrollTo(m.at() - page)
		case "d", "ctrl+d":
			m.scrollTo(m.at() + max(1, page/2))
		case "u", "ctrl+u":
			m.scrollTo(m.at() - max(1, page/2))
		case "g", "home":
			m.scrollTo(0)
		case "G", "end":
			m.scrollTo(m.end())
		}
		// The keys that go to a section leave it where it is while the help is over it.
		if m.helping {
			return m, nil
		}
		switch key {
		case "tab", "l", "right", "n":
			m.step(1)
		case "shift+tab", "h", "left", "p":
			m.step(-1)
		default:
			if n, err := strconv.Atoi(key); err == nil && n >= 1 {
				m.goTo(n - 1)
			}
		}
	}
	return m, nil
}

// visible is the rows of the section, or the help, on screen.
func (m Model) visible() []string {
	lines := m.lines()
	from := m.top
	if m.helping {
		lines, from = m.help(), m.helpTop
	}
	from = min(from, len(lines))
	return lines[from:min(len(lines), from+m.frame.rows)]
}

// place says how far down the section the screen is, and nothing where it all fits.
func (m Model) place() string {
	switch {
	case m.end() == 0:
		return ""
	case m.at() == 0:
		return "top"
	case m.at() >= m.end():
		return "end"
	}
	return strconv.Itoa(m.at()*100/m.end()) + "%"
}

func (m Model) View() string {
	if m.width < 1 || m.height < 1 {
		return ""
	}
	f := m.frame
	margin := strings.Repeat(" ", f.left)
	page := m.visible()
	rows := make([]string, 0, m.height)

	switch {
	case !f.chrome:
		for _, line := range page {
			rows = append(rows, margin+line)
		}
	case f.wide:
		rail := views.Rail(m.sections, m.current(), m.styles)
		gap := strings.Repeat(" ", railGap)
		rows = append(rows, "")
		for i := 0; i < f.rows; i++ {
			beside := strings.Repeat(" ", views.RailWidth)
			if i < len(rail) {
				beside = rail[i]
			}
			line := ""
			if i < len(page) {
				line = page[i]
			}
			rows = append(rows, margin+beside+gap+line)
		}
		rows = append(rows, "")
	default:
		for _, line := range views.Bar(m.sections, m.current(), f.page, m.styles) {
			rows = append(rows, margin+line)
		}
		for i := 0; i < f.rows; i++ {
			if i < len(page) {
				rows = append(rows, margin+page[i])
			} else {
				rows = append(rows, "")
			}
		}
	}
	for len(rows) < m.height-1 {
		rows = append(rows, "")
	}
	if f.chrome {
		foot := f.page
		if f.wide {
			foot += views.RailWidth + railGap
		}
		rows = append(rows, margin+views.Footer(foot, m.helping, m.place(), m.styles))
	}
	rows = rows[:min(len(rows), m.height)]
	for i, row := range rows {
		// A screen narrower than the footer or a margin still gets rows that fit it.
		rows[i] = ansi.Truncate(row, m.width, "")
	}
	// Words held together with a no-break space are shown with an ordinary one. The terminal's
	// own background shows through, so the app sits in it like any other program.
	return strings.ReplaceAll(strings.Join(rows, "\n"), "\u00a0", " ")
}
