// A map's briefing (maps/<map>.txt) as the side menu shows it. Pure.

/** The longest one shown. */
const MOST = 4000;

/**
 * The words of a briefing: the makers wrapped their lines by hand for a narrow window, so a paragraph's are joined
 * again. A list's lines, and those that stand alone, stay as they are.
 */
export function briefingOf(text: string): string | undefined {
  const paragraphs = text
    .replaceAll("\r", "")
    .replace(/[^\S\n]+/g, " ")
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .trim()
        .split("\n")
        .map((line) => line.trim())
        .reduce(
          (said, line) =>
            said === "" || /^[-*•]/.test(line) || said.endsWith(":") ? `${said}\n${line}` : `${said} ${line}`,
          "",
        )
        .trim(),
    )
    .filter((block) => block !== "" && !/^[-=*_\s]+$/.test(block));
  const whole = paragraphs.join("\n\n").slice(0, MOST).trim();
  return whole || undefined;
}
