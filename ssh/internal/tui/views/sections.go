package views

import (
	"regexp"
	"strings"
	"time"

	"portfolio-ssh/internal/career"
	"portfolio-ssh/internal/data"
	"portfolio-ssh/internal/dates"
	"portfolio-ssh/internal/theme"
)

const (
	// whenWidth is the column a record's dates sit in, and gapWidth the space after it. The
	// career chart uses the same two, so a span starts where the text of each job starts.
	whenWidth = 22
	gapWidth  = 2
	// besideFrom is the narrowest page that has room for that column. Below it, records stack.
	besideFrom = 64
	// proseWidth is the longest line running text is set to.
	proseWidth = 68
)

// Section is one section of the page, drawn.
type Section struct {
	Label string
	// Count is how many entries the section holds, or -1 where that is not worth showing.
	Count int
	// Lines starts with the section's rule and heading.
	Lines []string
}

// page draws sections at one width in one set of styles.
type page struct {
	limit int
	s     theme.Styles
}

// Sections draws every section of the page at limit columns, in the page's order. now is where
// the career chart ends.
func Sections(p *data.Portfolio, limit int, now time.Time, s theme.Styles) []Section {
	pg := page{limit: max(limit, 1), s: s}
	stack := 0
	for _, group := range p.Skills.Groups {
		stack += len(group.Items)
	}
	return []Section{
		pg.section("About", -1, pg.about(p.About, p.Links)),
		pg.section("Work", len(p.Experience.Items), pg.work(p, now)),
		pg.section("Education", len(p.Education.Items), pg.education(p.Education)),
		pg.section("Notable", len(p.Achievements.Items), pg.notable(p.Achievements)),
		pg.section("Stack", stack, pg.stack(p.Skills)),
		pg.section("Contact", -1, pg.contact(p.Identity, p.Links)),
	}
}

func (pg page) rule() string {
	return pg.s.Hairline.Render(strings.Repeat("─", pg.limit))
}

// section puts a hairline and a small heading over the content.
func (pg page) section(label string, count int, content []string) Section {
	lines := []string{pg.rule(), pg.s.Strong.Render(label), ""}
	return Section{Label: label, Count: count, Lines: append(lines, content...)}
}

// record is one entry in a section: when, or what kind, on the left and the thing itself on
// the right. On a narrow page the two stack. body draws the thing at the width it is given.
func (pg page) record(when []string, body func(limit int) []string) []string {
	styled := make([]string, len(when))
	for i, line := range when {
		style := pg.s.Quiet
		if i == 0 {
			style = pg.s.Prose
		}
		styled[i] = style.Render(line)
	}
	if pg.limit >= besideFrom {
		return beside(styled, whenWidth+gapWidth, body(pg.limit-whenWidth-gapWidth))
	}
	var above []string
	for _, line := range styled {
		above = append(above, wrapStyled(line, pg.limit)...)
	}
	return append(flow(above, "  ", pg.limit), body(pg.limit)...)
}

// records sets records under one another with a hairline between them.
func (pg page) records(records [][]string) []string {
	var out []string
	for i, record := range records {
		if i > 0 {
			out = append(out, "", pg.rule(), "")
		}
		out = append(out, record...)
	}
	return out
}

/*
 * What each personal account keeps, by the icon its link carries in data/links.json, and the
 * words in the About text that name it. The accounts are part of who Dhev is, not ways to
 * reach him, so they appear in About and nowhere else.
 */
var kept = map[string]*regexp.Regexp{
	"trakt":     regexp.MustCompile(`(?i)\bart films\b|\bfilms\b`),
	"anilist":   regexp.MustCompile(`(?i)\banime\b`),
	"hardcover": regexp.MustCompile(`(?i)\bbooks\b|\breading\b`),
}

// pastime is one personal link with the words of the About text that name it.
type pastime struct {
	link  data.LinkItem
	words string
}

// about sets the paragraphs, with the first mention of each pastime marked, then lists where
// each is kept. A terminal cannot hang a link on a word, so the address follows the word.
func (pg page) about(about data.About, links data.Links) []string {
	var personal []data.LinkItem
	for _, link := range links.Items {
		if link.Personal {
			personal = append(personal, link)
		}
	}

	limit := min(pg.limit, proseWidth)
	var out []string
	var found []pastime
	seen := map[string]bool{}
	for i, paragraph := range about.Paragraphs {
		text := typeset(paragraph)
		// The words to mark in this paragraph, each joined so it cannot break across lines.
		marked := map[string]bool{}
		for _, link := range personal {
			phrase := kept[link.Icon]
			if phrase == nil || seen[link.URL] {
				continue
			}
			at := phrase.FindStringIndex(text)
			if at == nil {
				continue
			}
			words := text[at[0]:at[1]]
			joined := strings.ReplaceAll(words, " ", nbsp)
			text = text[:at[0]] + joined + text[at[1]:]
			marked[joined] = true
			seen[link.URL] = true
			found = append(found, pastime{link: link, words: words})
		}
		if i > 0 {
			out = append(out, "")
		}
		for _, line := range wrap(text, limit) {
			out = append(out, pg.markWords(line, marked))
		}
	}
	for _, link := range personal {
		if !seen[link.URL] {
			found = append(found, pastime{link: link, words: link.Label})
		}
	}
	if len(found) == 0 {
		return out
	}

	column := 0
	for _, item := range found {
		column = max(column, width(item.words))
	}
	out = append(out, "")
	for _, item := range found {
		out = append(out, pg.listed(pg.s.Kept.Render(item.words), column+3, func(limit int) []string {
			return address(pg.s, item.link.URL, item.link.URL, limit)
		})...)
	}
	return out
}

// markWords styles one line of prose, with the words in marked set apart as kept accounts.
func (pg page) markWords(line string, marked map[string]bool) string {
	var b strings.Builder
	run := ""
	flush := func() {
		if run != "" {
			b.WriteString(pg.s.Prose.Render(run))
			run = ""
		}
	}
	for i, word := range strings.Split(line, " ") {
		if i > 0 {
			run += " "
		}
		// A marked word may carry the comma or full stop that follows it.
		bare := strings.TrimRight(word, ".,;:!?")
		if marked[bare] {
			flush()
			b.WriteString(pg.s.Kept.Render(bare))
			run = word[len(bare):]
			continue
		}
		run += word
	}
	flush()
	return b.String()
}

// listed sets a short label with something beside it, or above it on a page too narrow for both.
func (pg page) listed(label string, column int, thing func(limit int) []string) []string {
	if pg.limit < column+20 {
		return append(wrapStyled(label, pg.limit), thing(pg.limit)...)
	}
	return beside([]string{label}, column, thing(pg.limit-column))
}

// work is the history as a chart, then each job as a record.
func (pg page) work(p *data.Portfolio, now time.Time) []string {
	var out []string
	if c := career.Build(p.Education, p.Experience, now); c != nil {
		out = append(out, pg.chart(c)...)
		out = append(out, "")
	}
	var jobs [][]string
	for _, job := range p.Experience.Items {
		jobs = append(jobs, pg.job(job, p.Skills))
	}
	return append(out, pg.records(jobs)...)
}

func (pg page) job(job data.ExperienceItem, skills data.Skills) []string {
	steps := roleSteps(job)
	when := []string{dates.Range(job.Start, job.End), job.Location}
	return pg.record(when, func(limit int) []string {
		out := set(pg.s.Strong, job.Company, limit)
		role := job.Role
		if len(steps) > 0 {
			role = teamOf(job)
		}
		out = append(out, set(pg.s.Prose, role, limit)...)
		if len(steps) > 0 {
			out = append(out, "")
			out = append(out, pg.roles(steps, limit)...)
		}
		out = append(out, "")
		out = append(out, set(pg.s.Prose, typeset(job.Description), min(limit, proseWidth))...)
		if used := skillsUsedIn(job, skills); len(used) > 0 {
			label := "Stack  "
			out = append(out, "")
			out = append(out, beside([]string{pg.s.Quiet.Render(label)}, len(label), set(pg.s.Prose, strings.Join(used, ", "), limit-len(label)))...)
		}
		return out
	})
}

// roleStep is one title held within a job.
type roleStep struct {
	data.Role
	// current marks the role held now.
	current bool
}

// roleSteps lists a job's roles, newest first. Empty when the data gives the job a single role.
func roleSteps(job data.ExperienceItem) []roleStep {
	if len(job.Roles) < 2 {
		return nil
	}
	steps := make([]roleStep, len(job.Roles))
	for i, role := range job.Roles {
		steps[i] = roleStep{Role: role, current: dates.IsOpen(role.End)}
	}
	return steps
}

// teamOf is the job's role line without the current title in front of it: the team.
func teamOf(job data.ExperienceItem) string {
	if len(job.Roles) > 0 {
		if team, ok := strings.CutPrefix(job.Role, job.Roles[0].Title+", "); ok {
			return team
		}
	}
	return job.Role
}

// roles is the small table of titles held at one company. Green is the one held now; its
// dates end in "Present", so the table reads the same without colour.
func (pg page) roles(steps []roleStep, limit int) []string {
	column := 0
	for _, step := range steps {
		column = max(column, width(step.Title))
	}
	var out []string
	for _, step := range steps {
		style := pg.s.Prose.Bold(true)
		if step.current {
			style = pg.s.Live.Bold(true)
		}
		when := dates.Range(step.Start, step.End)
		if column+3+width(when) > limit {
			out = append(out, set(style, step.Title, limit)...)
			out = append(out, set(pg.s.Quiet, when, limit)...)
			continue
		}
		out = append(out, pad(style.Render(step.Title), column+3)+pg.s.Quiet.Render(when))
	}
	return out
}

// skillsUsedIn lists the skills a job's role and description name, in the order
// data/skills.json lists them.
func skillsUsedIn(job data.ExperienceItem, skills data.Skills) []string {
	text := job.Role + " " + job.Description
	var used []string
	for _, group := range skills.Groups {
		for _, skill := range group.Items {
			if mentions(text, skill) {
				used = append(used, skill)
			}
		}
	}
	return used
}

// mentions reports whether text names skill as a whole word. Two-letter names such as Go
// match case.
func mentions(text, skill string) bool {
	flags := "(?i)"
	if len(skill) <= 2 {
		flags = ""
	}
	whole, err := regexp.Compile(flags + `(^|[^A-Za-z0-9])` + regexp.QuoteMeta(skill) + `([^A-Za-z0-9]|$)`)
	return err == nil && whole.MatchString(text)
}

func (pg page) education(education data.Education) []string {
	var schools [][]string
	for _, school := range education.Items {
		schools = append(schools, pg.record([]string{dates.Range(school.Start, school.End)}, func(limit int) []string {
			out := set(pg.s.Strong, school.Institution, limit)
			return append(out, set(pg.s.Prose, school.Degree+", CGPA "+school.CGPA, limit)...)
		}))
	}
	return pg.records(schools)
}

// notable is the papers and awards.
func (pg page) notable(achievements data.Achievements) []string {
	var items [][]string
	for _, item := range achievements.Items {
		kind := strings.ToUpper(item.Type[:min(1, len(item.Type))]) + item.Type[min(1, len(item.Type)):]
		items = append(items, pg.record([]string{kind}, func(limit int) []string {
			out := set(pg.s.Strong, typeset(item.Title), limit)
			out = append(out, set(pg.s.Prose, item.Venue, limit)...)
			if item.URL != "" {
				out = append(out, "")
				out = append(out, address(pg.s, item.URL, item.URL, limit)...)
			}
			return out
		}))
	}
	return pg.records(items)
}

// stack sets every group the same way: its label, then what is in it.
func (pg page) stack(skills data.Skills) []string {
	column := 0
	for _, group := range skills.Groups {
		column = max(column, width(group.Label))
	}
	column += gapWidth
	sep := pg.s.Mark.Render(" · ")

	stacked := pg.limit < column+20
	var out []string
	for _, group := range skills.Groups {
		if stacked && len(out) > 0 {
			out = append(out, "")
		}
		out = append(out, pg.listed(pg.s.Quiet.Render(group.Label), column, func(limit int) []string {
			var items []string
			for _, item := range group.Items {
				// A name of several words stays whole unless it is wider than the line.
				items = append(items, set(pg.s.Text, strings.ReplaceAll(item, " ", nbsp), limit)...)
			}
			return flow(items, sep, limit)
		})...)
	}
	return out
}

// contact is the address, then where else to reach Dhev, with the resume last. The personal
// accounts are in About.
func (pg page) contact(identity data.Identity, links data.Links) []string {
	type place struct{ label, url string }
	var places []place
	for _, link := range links.Items {
		if !link.Personal {
			places = append(places, place{link.Label, link.URL})
		}
	}
	resume := identity.ResumeURL
	if resume == "" {
		resume = "https://" + identity.Domain + "/resume.pdf"
	}
	places = append(places, place{"Resume", resume})

	column := 0
	for _, p := range places {
		column = max(column, width(p.label))
	}
	column += gapWidth

	var out []string
	for _, line := range chop(identity.Email, pg.limit) {
		out = append(out, pg.s.Href("mailto:"+identity.Email, pg.s.Strong.Underline(true).Render(line)))
	}
	out = append(out, "")
	for _, p := range places {
		out = append(out, pg.listed(pg.s.Quiet.Render(p.label), column, func(limit int) []string {
			return address(pg.s, p.url, p.url, limit)
		})...)
	}
	return out
}
