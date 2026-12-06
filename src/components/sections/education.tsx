import { RecordItem, RecordTitle } from "@/components/ui/record";
import { Section } from "@/components/ui/section";
import { dateRange } from "@/lib/format";
import type { Education as EducationData } from "@/lib/types";

export function Education({ education }: { education: EducationData }) {
  return (
    <Section id="education">
      {education.items.map((school) => (
        <RecordItem key={school.institution} when={[dateRange(school.start, school.end)]}>
          <RecordTitle>{school.institution}</RecordTitle>
          <p className="record-role">
            {school.degree}, CGPA {school.cgpa}
          </p>
        </RecordItem>
      ))}
    </Section>
  );
}
