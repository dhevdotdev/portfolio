import type { ReactNode } from "react";
import "./record.css";

/** One entry in a section: when or what kind on the left, the thing itself on the right. */
export function RecordItem({ id, when, children }: { id?: string; when: string[]; children: ReactNode }) {
  return (
    <article className="record" id={id} tabIndex={id ? -1 : undefined}>
      <p className="record-when">
        {when.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </p>
      <div>{children}</div>
    </article>
  );
}

/** The title of a record: a company, a school, a paper. Long titles are set a step smaller. */
export function RecordTitle({ long = false, children }: { long?: boolean; children: ReactNode }) {
  return <h3 className={long ? "record-title record-title-long" : "record-title"}>{children}</h3>;
}
