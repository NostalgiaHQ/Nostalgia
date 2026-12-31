// A number that changes while one looks at it: a clock, the rounds in a magazine. Each digit has a place of the same width,
// so the others stay where they are. Optima can do that by itself; Cabin (letters.scss) has no such digits.
import css from "./Digits.module.scss";

export function Digits({ of }: { of: string | number }) {
  const text = String(of);
  return (
    <>
      <span className={css.read}>{text}</span>
      <span aria-hidden="true">
        {[...text].map((sign, place) =>
          /\d/.test(sign) ? (
            // From the right, as the last digit is the one that is always there.
            <span key={text.length - place} className={css.digit}>
              <span>{sign}</span>
            </span>
          ) : (
            sign
          ),
        )}
      </span>
    </>
  );
}
