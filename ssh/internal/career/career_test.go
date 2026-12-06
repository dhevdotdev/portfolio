package career

import (
	"math"
	"testing"
	"time"

	"portfolio-ssh/internal/data"
)

var (
	education = data.Education{Items: []data.EducationItem{
		{Institution: "A College", Degree: "B.E. Computing", Start: "Nov 2020", End: "2024"},
	}}
	experience = data.Experience{Items: []data.ExperienceItem{
		{
			Company: "Now Co", Start: "Jun 2024", End: "Present",
			Roles: []data.Role{
				{Title: "SDE II", Start: "Aug 2026", End: "Present"},
				{Title: "SDE I", Start: "Jun 2024", End: "Jul 2026"},
			},
		},
		{Company: "Summer Co", Start: "Jun 2023", End: "Aug 2023"},
	}}
	now = time.Date(2026, time.December, 6, 6, 30, 0, 0, time.UTC)
)

func near(a, b float64) bool { return math.Abs(a-b) < 1e-9 }

func TestBuildOrdersSpansOldestFirstWithRolesUnderTheirJob(t *testing.T) {
	c := Build(education, experience, now)
	var names []string
	for _, span := range c.Spans {
		names = append(names, span.Name)
	}
	want := []string{"B.E. Computing", "Summer Co", "Now Co", "SDE I", "SDE II"}
	if len(names) != len(want) {
		t.Fatalf("spans = %v, want %v", names, want)
	}
	for i := range want {
		if names[i] != want[i] {
			t.Fatalf("spans = %v, want %v", names, want)
		}
	}
	for i, child := range []bool{false, false, false, true, true} {
		if c.Spans[i].Child != child {
			t.Errorf("%s: child = %v, want %v", c.Spans[i].Name, c.Spans[i].Child, child)
		}
	}
}

func TestBuildPlacesSpansToScale(t *testing.T) {
	c := Build(education, experience, now)
	// The axis runs from January 2020 to 6 December 2026, in months.
	total := float64(2026*12+11) + 6.0/31 - 2020*12
	if c.From != 2020 || !near(c.Year, 12/total) {
		t.Fatalf("axis from %d with year %v, want 2020 with %v", c.From, c.Year, 12/total)
	}
	if len(c.Ticks) != 7 || c.Ticks[0].Year != 2020 || c.Ticks[6].Year != 2026 || !near(c.Ticks[6].At, 72/total) {
		t.Fatalf("ticks = %+v", c.Ticks)
	}

	degree, summer, job, first, second := c.Spans[0], c.Spans[1], c.Spans[2], c.Spans[3], c.Spans[4]
	// November 2020 to the end of 2024: a bare year at the end means December.
	if !near(degree.At, 10/total) || !near(degree.Length, 50/total) {
		t.Errorf("degree at %v for %v", degree.At, degree.Length)
	}
	// June to August is three months: the end month is included.
	if !near(summer.At, 41/total) || !near(summer.Length, 3/total) {
		t.Errorf("summer job at %v for %v", summer.At, summer.Length)
	}
	if !near(job.At+job.Length, 1) || !near(second.At+second.Length, 1) {
		t.Errorf("open spans end at %v and %v, want the right edge", job.At+job.Length, second.At+second.Length)
	}
	if !near(first.At, job.At) || !near(first.At+first.Length, second.At) {
		t.Errorf("the first role should start with the job and hand over to the second")
	}
}

func TestBuildMarksOpenSpansAndUndatedEnds(t *testing.T) {
	c := Build(education, experience, now)
	degree, summer, job, first, second := c.Spans[0], c.Spans[1], c.Spans[2], c.Spans[3], c.Spans[4]
	if !degree.FadeEnd || degree.FadeStart || degree.Open {
		t.Errorf("degree: %+v, want a faded end only", degree)
	}
	if summer.FadeEnd || summer.FadeStart || summer.Open {
		t.Errorf("summer job: %+v, want no fade and closed", summer)
	}
	if !job.Open || !second.Open || first.Open || job.FadeEnd {
		t.Errorf("open: job %v, first role %v, second role %v", job.Open, first.Open, second.Open)
	}
	if degree.When != "Nov\u00a02020 – 2024" {
		t.Errorf("when = %q", degree.When)
	}
}

func TestBuildWithNothingToDraw(t *testing.T) {
	if c := Build(data.Education{}, data.Experience{}, now); c != nil {
		t.Fatalf("got %+v, want nil", c)
	}
	undated := data.Experience{Items: []data.ExperienceItem{{Company: "Sometime", Start: "a while ago", End: "Present"}}}
	if c := Build(data.Education{}, undated, now); c != nil {
		t.Fatalf("a job with no year should not be drawn, got %+v", c)
	}
}

func TestASingleRoleIsNotDrawnUnderItsJob(t *testing.T) {
	one := data.Experience{Items: []data.ExperienceItem{{
		Company: "Solo", Start: "Jan 2022", End: "Present",
		Roles: []data.Role{{Title: "Engineer", Start: "Jan 2022", End: "Present"}},
	}}}
	if c := Build(data.Education{}, one, now); len(c.Spans) != 1 {
		t.Fatalf("spans = %+v, want the job alone", c.Spans)
	}
}
