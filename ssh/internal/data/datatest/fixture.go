// Package datatest holds a small portfolio for tests, so they do not depend on what
// data/*.json says today.
package datatest

import "portfolio-ssh/internal/data"

// Portfolio returns a portfolio with one of everything the app draws: a job with two roles,
// a job with one, a degree dated to the year at its end, a paper with a long address, and
// links of both kinds.
func Portfolio() *data.Portfolio {
	return &data.Portfolio{
		Identity: data.Identity{
			Name:      "Dhev Sabharish",
			Domain:    "example.dev",
			Location:  "Chennai, India",
			Email:     "hi@example.dev",
			Title:     "Fullstack developer",
			Tagline:   "Backend systems, infrastructure, and the occasional 2am dotfile rewrite.",
			ResumeURL: "https://example.dev/resume.pdf",
		},
		About: data.About{Paragraphs: []string{
			"I've built across the stack, and I care about what holds up in production.",
			"When I'm not in a terminal, I'm watching art films, burning through anime or reading.",
		}},
		Experience: data.Experience{Items: []data.ExperienceItem{
			{
				Company: "Now Co", Location: "Chennai", Role: "SDE II, Platform Team", Start: "Jun 2024", End: "Present",
				Roles: []data.Role{
					{Title: "SDE II", Start: "Aug 2026", End: "Present"},
					{Title: "SDE I", Start: "Jun 2024", End: "Jul 2026"},
				},
				Description: "Run the deploy pipeline in Go and TypeScript. It's on AWS.",
			},
			{
				Company: "Summer Co", Location: "Bangalore", Role: "Intern", Start: "Jun 2023", End: "Aug 2023",
				Description: "Built a configuration system in React.",
			},
		}},
		Education: data.Education{Items: []data.EducationItem{
			{Institution: "A College of Engineering", Degree: "B.E. Computing", CGPA: "9.43", Start: "Nov 2020", End: "2024"},
		}},
		Achievements: data.Achievements{Items: []data.AchievementItem{
			{
				Type: "publication", Title: "A paper with a fairly long title about a model", Venue: "A Journal (2024)",
				URL: "https://journal.example.org/articles/10.1186/s13638-024-02397-3/with/a/long/path/to/read",
			},
			{Type: "award", Title: "Employee of the Quarter", Venue: "Now Co"},
		}},
		Skills: data.Skills{Groups: []data.SkillGroup{
			{Label: "primary", Items: []string{"TypeScript", "Java"}},
			{Label: "languages", Items: []string{"JavaScript", "Go"}},
			{Label: "frameworks", Items: []string{"React", "Spring Boot"}},
			{Label: "cloud", Items: []string{"AWS"}},
		}},
		Links: data.Links{Items: []data.LinkItem{
			{Label: "GitHub", URL: "https://github.com/example", Icon: "github"},
			{Label: "Trakt", URL: "https://trakt.tv/users/example", Icon: "trakt", Personal: true},
			{Label: "Anilist", URL: "https://anilist.co/user/example/", Icon: "anilist", Personal: true},
			{Label: "Hardcover", URL: "https://hardcover.app/@example", Icon: "hardcover", Personal: true},
			{Label: "Letterboxd", URL: "https://letterboxd.com/example", Icon: "letterboxd", Personal: true},
		}},
	}
}
