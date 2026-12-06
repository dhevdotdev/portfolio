"use client";

import { useEffect, useState } from "react";
import { HOME_TIME_ZONE } from "@/lib/format";

const timeFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: HOME_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
});

/**
 * The time where Dhev is, kept current. The server cannot know it, so the first render holds
 * the width with a hidden placeholder and the meta line does not rewrap when the time arrives.
 */
export function HeroClock() {
  const [time, setTime] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setTime(timeFormat.format(new Date()).toLowerCase());
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);

  return (
    <span className="hero-time" data-pending={time ? undefined : ""}>
      {time ?? "0:00 pm"} there now
    </span>
  );
}
