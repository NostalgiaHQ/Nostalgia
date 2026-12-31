"use client";

// Whose eyes one looks through while one waits for the next start or only watches, and what leads to another's.
import type { HudParts } from "@/lib/et/hud/link";
import { useSource } from "@/lib/et/hud/useSource";
import type { ClassName } from "@/lib/et/hud/classes";
import type { WhoView } from "@/lib/et/hud/view";
import { SignIcon } from "../Signs";
import { KeyAt, LeftButton, USE } from "../Key";
import css from "./Top.module.scss";
import { Who } from "./Who";

export function Watched({ parts }: { parts: Pick<HudParts, "wait" | "watch"> }) {
  const wait = useSource(parts.wait);
  const watch = useSource(parts.watch);
  if (wait) return wait.through && <Eyes of={wait.through} cls={wait.cls} next="Next friend" />;
  if (!watch) return null;
  const others = watch.others > 0 && (
    <span className={css.others}>
      {watch.others} {watch.others === 1 ? "other watches" : "others watch"}
    </span>
  );
  if (watch.through)
    return (
      <Eyes of={watch.through} cls={watch.cls} next="Next player">
        <span>
          <KeyAt at={USE} />
          Fly freely
        </span>
        {others}
      </Eyes>
    );
  return (
    <p className={css.watched}>
      <SignIcon sign="binoculars" size={17} />
      <b>You watch</b>
      <span>
        <LeftButton />
        Follow a player
      </span>
      {others}
    </p>
  );
}

const Eyes = ({
  of,
  cls,
  next,
  children,
}: {
  of: WhoView;
  cls: ClassName | null;
  next: string;
  children?: React.ReactNode;
}) => (
  <p className={css.watched} data-side={of.side ?? undefined}>
    {cls && <SignIcon sign={cls} size={17} />}
    <Who who={of} />
    <span>
      <LeftButton />
      {next}
    </span>
    {children}
  </p>
);
