import { Section } from "@/components/ui/section";
import { resumePath } from "@/lib/format";
import type { Identity, Links } from "@/lib/types";
import "./contact.css";

/**
 * The address, then where else to reach Dhev, with the resume last. The personal accounts
 * are in About, and the ssh command is in the hero only.
 */
export function Contact({ identity, links }: { identity: Identity; links: Links }) {
  return (
    <Section id="contact">
      <p className="contact-email">
        <a href={`mailto:${identity.email}`}>{identity.email}</a>
      </p>
      <ul className="links contact-links">
        {links.items
          .filter((link) => !link.personal)
          .map((link) => (
            <li key={link.url}>
              <a href={link.url} target="_blank" rel="noopener noreferrer">
                {link.label}
              </a>
            </li>
          ))}
        <li>
          <a href={resumePath(identity)}>Resume</a>
        </li>
      </ul>
    </Section>
  );
}
