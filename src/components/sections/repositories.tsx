"use client";

import { useRepoFeed } from "@/components/repo-feed";
import { Section } from "@/components/ui/section";
import type { CSSVars } from "@/lib/css-vars";
import { slug, typeset } from "@/lib/format";
import { describeSource } from "@/lib/repos";
import "./repositories.css";

/**
 * Every repository on one line each, in columns read downwards: name, then language. What a
 * repository is shows on the line under the index for the one pointed at or focused, and under
 * each name where there is no pointer to hover with. The note beside the heading says where
 * the list came from, with a dot that is green when the answer is live.
 */
export function Repositories() {
  const { repos, source, snapshot } = useRepoFeed();
  const rows: CSSVars = {
    "--rows-3": Math.ceil(repos.length / 3),
    "--rows-2": Math.ceil(repos.length / 2),
  };

  return (
    <Section
      id="repositories"
      aside={
        <p className="repo-source" data-kind={source.kind === "live" ? "live" : "saved"}>
          {describeSource(source, snapshot)}
        </p>
      }
    >
      <ul className="repo-index" style={rows}>
        {repos.map((repo) => {
          const about = `repo-${slug(repo.name)}-about`;
          return (
            <li key={repo.name}>
              <div className="repo-line">
                <a
                  href={repo.html_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-describedby={repo.description ? about : undefined}
                >
                  <span className="repo-name">{repo.name}</span>
                </a>
                <span className="repo-leader" aria-hidden="true" />
                <span className="repo-lang">{repo.language ?? ""}</span>
              </div>
              {repo.description && (
                <p className="repo-tip" id={about}>
                  <b aria-hidden="true">{repo.name}</b>
                  {typeset(repo.description)}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
