import { RecordItem, RecordTitle } from "@/components/ui/record";
import { Section } from "@/components/ui/section";
import { buildCareer } from "@/lib/career";
import { roleSteps, skillsUsedIn, teamOf, type RoleStep } from "@/lib/experience";
import { dateRange, slug, typeset } from "@/lib/format";
import type { Education, Experience, ExperienceItem, Skills } from "@/lib/types";
import { CareerChart } from "./career-chart";
import "./work.css";

/** The roles held at one company, newest first. The one held now is marked by its colour. */
function Roles({ steps, company }: { steps: RoleStep[]; company: string }) {
  return (
    <ol className="roles" role="list" aria-label={`Roles at ${company}, newest first`}>
      {steps.map((step) => (
        <li key={step.title} data-current={step.current || undefined}>
          <span className="roles-title">{step.title}</span>
          <span className="roles-when">{dateRange(step.start, step.end)}</span>
        </li>
      ))}
    </ol>
  );
}

function Job({ job, skills }: { job: ExperienceItem; skills: Skills }) {
  const steps = roleSteps(job);
  const used = skillsUsedIn(job, skills);
  return (
    <RecordItem id={`job-${slug(job.company)}`} when={[dateRange(job.start, job.end), job.location]}>
      <RecordTitle>{job.company}</RecordTitle>
      <p className="record-role">{steps.length > 0 ? teamOf(job) : job.role}</p>
      {steps.length > 0 && <Roles steps={steps} company={job.company} />}
      <p className="record-desc">{typeset(job.description)}</p>
      {used.length > 0 && (
        <p className="record-used">
          <a className="text-link" href="#stack">
            Stack
          </a>
          <span>{used.join(", ")}</span>
        </p>
      )}
    </RecordItem>
  );
}

/** Work: the history as a chart, then each job as a record. `now` is where the chart ends. */
export function Work({
  experience,
  education,
  skills,
  now,
}: {
  experience: Experience;
  education: Education;
  skills: Skills;
  now: Date;
}) {
  const career = buildCareer(education, experience, now);
  return (
    <Section id="work">
      {career && <CareerChart career={career} />}
      {experience.items.map((job) => (
        <Job key={job.company} job={job} skills={skills} />
      ))}
    </Section>
  );
}
