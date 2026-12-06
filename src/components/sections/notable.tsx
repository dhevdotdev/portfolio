import { RecordItem, RecordTitle } from "@/components/ui/record";
import { Section } from "@/components/ui/section";
import { typeset } from "@/lib/format";
import type { Achievements } from "@/lib/types";

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Papers and awards. */
export function Notable({ achievements }: { achievements: Achievements }) {
  return (
    <Section id="notable">
      {achievements.items.map((item) => (
        <RecordItem key={item.title} when={[capitalize(item.type)]}>
          <RecordTitle long>{typeset(item.title)}</RecordTitle>
          <p className="record-role">{item.venue}</p>
          {item.url && (
            <p className="record-more">
              <a className="text-link" href={item.url} target="_blank" rel="noopener noreferrer">
                {item.type === "publication" ? "Read the paper" : "Open the link"}
              </a>
            </p>
          )}
        </RecordItem>
      ))}
    </Section>
  );
}
