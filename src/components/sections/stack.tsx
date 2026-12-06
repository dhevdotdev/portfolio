import { Section } from "@/components/ui/section";
import type { Skills } from "@/lib/types";
import "./stack.css";

export function Stack({ skills }: { skills: Skills }) {
  return (
    <Section id="stack">
      <dl className="stack">
        {skills.groups.map((group) => (
          <div key={group.label}>
            <dt>{group.label}</dt>
            <dd>
              <ul>
                {group.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
