// Package views draws the page: the hero and each section, as lines of styled text.
package views

import (
	"strings"
	"time"

	"portfolio-ssh/internal/data"
	"portfolio-ssh/internal/theme"
)

// home is where Dhev is. The data gives the city; the zone follows from it, and India keeps
// one offset all year.
var home = time.FixedZone("IST", 5*60*60+30*60)

// HeroState is what changes on the hero while the app runs.
type HeroState struct {
	// Typed is how many beats of typing the name have passed: one for each letter and one for
	// the break between its two lines.
	Typed int
	// CursorOn is the blink. It only shows once the name is typed; until then the cursor is steady.
	CursorOn bool
	Now      time.Time
}

// nameLines splits the name the way the page does: the first word, then the rest.
func nameLines(name string) (first, last string) {
	first, last, _ = strings.Cut(strings.TrimSpace(name), " ")
	return first, last
}

// NameBeats is how many beats typing the whole name takes.
func NameBeats(name string) int {
	first, last := nameLines(name)
	return len([]rune(first)) + 1 + len([]rune(last))
}

// typedName works out how much of each line is typed and whether the cursor has reached the
// second. It waits one beat after the first name, which is the line break.
func typedName(first, last string, typed int) (shownFirst, shownLast string, onLast bool) {
	a, b := []rune(first), []rune(last)
	shownFirst = string(a[:min(max(typed, 0), len(a))])
	shownLast = string(b[:min(max(typed-len(a)-1, 0), len(b))])
	return shownFirst, shownLast, typed > len(a)
}

// name draws the name on two lines with the cursor after what has been typed. The lines keep
// their place whatever is typed, so nothing moves as the name arrives.
func name(identity data.Identity, large bool, st HeroState, s theme.Styles) []string {
	first, last := nameLines(identity.Name)
	shownFirst, shownLast, onLast := typedName(first, last, st.Typed)
	done := st.Typed >= NameBeats(identity.Name)
	cursor := !done || st.CursorOn

	if large {
		var out []string
		for i, shown := range []string{shownFirst, shownLast} {
			rows := setInFace(shown)
			here := cursor && (i == 1) == onLast
			for row := range rows {
				line := s.Strong.Render(rows[row])
				if here {
					gap := ""
					if shown != "" {
						gap = " "
					}
					line += gap + s.Now.Render(faceCursor[row])
				}
				out = append(out, line)
			}
		}
		return out
	}

	lines := []string{s.Strong.Render(shownFirst), s.Strong.Render(shownLast)}
	if cursor {
		at := 0
		if onLast {
			at = 1
		}
		lines[at] += s.Now.Render("█")
	}
	return lines
}

// largeFrom is the shortest screen the name is set large on. Below it the name alone would
// fill the screen.
const largeFrom = 14

// largeNameFits reports whether the name can be set in the large face in limit columns.
func largeNameFits(identity data.Identity, limit int) bool {
	first, last := nameLines(identity.Name)
	// One column of gap and one of cursor follow the longer line.
	return inFace(first+last) && max(faceWidth(first), faceWidth(last))+2 <= limit
}

// heroBody is everything on the hero under the name. Tight leaves out the empty row above the
// links, for a screen one row short of holding it all.
func heroBody(identity data.Identity, limit int, tight bool, st HeroState, s theme.Styles) []string {
	out := set(s.Prose, typeset(identity.Tagline), min(limit, 44))

	var meta []string
	for _, item := range []string{identity.Title, identity.Location, st.Now.In(home).Format("3:04 pm") + " there now"} {
		// Each stays on one line where the page is wide enough to hold it.
		meta = append(meta, set(s.Quiet, strings.ReplaceAll(item, " ", nbsp), limit)...)
	}
	out = append(out, "")
	out = append(out, flow(meta, s.Mark.Render(" / "), limit)...)

	site := "https://" + identity.Domain
	resume := identity.ResumeURL
	if resume == "" {
		resume = site + "/resume.pdf"
	}
	links := address(s, site, site, limit)
	links = append(links, address(s, resume, resume, limit)...)
	links = append(links, address(s, "mailto:"+identity.Email, identity.Email, limit)...)
	if !tight {
		out = append(out, "")
	}
	out = append(out, flow(links, "   ", limit)...)
	return append(out, set(s.Quiet, "This site also runs in your browser.", limit)...)
}

// Hero draws the first screen: the name, what Dhev does, where and when he is, and the ways
// out to the web, with a cue at the foot that the page goes on. It fills height rows when its
// content fits in them, and is as tall as its content when it does not: the page scrolls.
func Hero(identity data.Identity, limit, height int, st HeroState, s theme.Styles) []string {
	large := largeNameFits(identity, limit) && height >= largeFrom
	content := append(name(identity, large, st, s), "")
	body := heroBody(identity, limit, false, st, s)
	if len(content)+len(body) > height {
		body = heroBody(identity, limit, true, st, s)
	}
	content = append(content, body...)

	// Room for the cue and a clear row above it, or no cue at all.
	if len(content)+2 > height {
		return content
	}
	out := make([]string, 0, height)
	// Centred in the space above the cue, which sits it a little above the middle.
	above := (height - 1 - len(content)) / 2
	for range above {
		out = append(out, "")
	}
	out = append(out, content...)
	for len(out) < height-1 {
		out = append(out, "")
	}
	return append(out, s.Quiet.Render("↓ About"))
}
