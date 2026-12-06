// Package tui is the app itself: one page that scrolls, with an index of its sections. It is
// the web page (src/app/page.tsx) in a terminal, and follows the same DESIGN.md.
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
	// sections is the page below the hero, drawn for the current width. starts holds the line
	// each one's heading is on, and length the length of the whole page with the hero.
	sections []views.Section
	starts   []int
	body     []string
	hero     int
	length   int

	// top is the first line of the page on screen, and helpTop the first line of the help
	// while that is open: on a short screen the help scrolls too.
	top     int
	helpTop int
	// reading is the section a key last went to, or -1 once the page has been scrolled since.
	// Near the end of the page a section cannot reach the top of the screen, so where the
	// screen is does not always say which one was asked for.
	reading int
	helping bool

	typed    int
	cursorOn bool
}

func NewModel(p *data.Portfolio, width, height int, r *lipgloss.Renderer) Model {
	m := Model{portfolio: p, styles: theme.NewStyles(r), now: time.Now, reading: -1, cursorOn: true}
	m.resize(width, height)
	return m
}

func (m Model) Init() tea.Cmd {
	return tick(typeFirst)
}

// resize redraws the page for a new screen size and keeps the place in it.
func (m *Model) resize(width, height int) {
	at := m.current()
	m.width, m.height = width, height
	if width < 1 || height < 1 {
		return
	}
	m.frame = divide(width, height)
	m.sections = views.Sections(m.portfolio, m.frame.page, m.now(), m.styles)
	m.hero = len(m.heroLines())

	m.body, m.starts = nil, nil
	for i, section := range m.sections {
		if i > 0 {
			m.body = append(m.body, "", "")
		}
		// A section is gone to by its heading, which is the line under its rule.
		m.starts = append(m.starts, m.hero+len(m.body)+1)
		m.body = append(m.body, section.Lines...)
	}
	m.body = append(m.body, "")
	m.length = m.hero + len(m.body)

	// The same section stays on screen, since its line number has changed.
	if at >= 0 {
		m.top = m.starts[at]
	}
	m.top = min(max(m.top, 0), m.last())
}

func (m Model) heroLines() []string {
	state := views.HeroState{Typed: m.typed, CursorOn: m.cursorOn, Now: m.now()}
	return views.Hero(m.portfolio.Identity, m.frame.page, m.frame.rows, state, m.styles)
}

// last is the furthest the page scrolls.
func (m Model) last() int {
	return max(0, m.length-m.frame.rows)
}

// current is the section being read, or -1 on the hero.
func (m Model) current() int {
	if m.reading >= 0 {
		return m.reading
	}
	if len(m.starts) == 0 {
		return -1
	}
	if m.top > 0 && m.top >= m.last() {
		return len(m.starts) - 1
	}
	at := -1
	for i, start := range m.starts {
		// A section counts as being read once its heading is near the top of the screen.
		if start <= m.top+m.frame.rows/3 {
			at = i
		}
	}
	return at
}

// help is the list of keys, drawn for the current width.
func (m Model) help() []string {
	return views.Help(m.frame.page, m.styles)
}

// scrollTo moves whatever is on screen, the page or the help over it, to a line.
func (m *Model) scrollTo(line int) {
	if m.helping {
		m.helpTop = min(max(line, 0), max(0, len(m.help())-m.frame.rows))
		return
	}
	m.top = min(max(line, 0), m.last())
	m.reading = -1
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

// goTo puts a section's heading at the top of the screen, or as near as the page allows.
func (m *Model) goTo(section int) {
	if section < 0 || section >= len(m.starts) {
		return
	}
	m.top = min(m.starts[section], m.last())
	m.reading = section
}

// step moves to the next section or the previous one. Past either end it goes to the hero.
func (m *Model) step(by int) {
	to := m.current() + by
	switch {
	case to >= len(m.starts), to == -1:
		m.scrollTo(0)
	case to < -1:
		m.goTo(len(m.starts) - 1)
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
		// The keys that go to a section leave the page where it is while the help is over it.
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

// visible is the rows of the page on screen.
func (m Model) visible() []string {
	if m.helping {
		lines := m.help()
		from := min(m.helpTop, len(lines))
		return lines[from:min(len(lines), from+m.frame.rows)]
	}
	var hero []string
	if m.top < m.hero {
		hero = m.heroLines()
	}
	out := make([]string, 0, m.frame.rows)
	for line := m.top; line < m.top+m.frame.rows && line < m.length; line++ {
		if line < m.hero {
			out = append(out, hero[line])
		} else {
			out = append(out, m.body[line-m.hero])
		}
	}
	return out
}

// place says how far down the page the screen is.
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
	// Words held together with a no-break space are shown with an ordinary one.
	return strings.ReplaceAll(m.styles.Paint(rows, m.width), "\u00a0", " ")
}
