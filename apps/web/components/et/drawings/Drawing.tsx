import type { Drawing } from "./parts";

export interface DrawingProps {
  parts: Drawing;
  /** "left top width height" of what the parts are drawn on. */
  box: string;
  width: number;
  height: number;
  className?: string;
  /** What a screen reader says; without it the drawing only repeats the words beside it. */
  label?: string;
}

/** One of our drawings as a picture, in the colour of the text around it. Its size is a style too: the theme draws every
    svg as high as the text, and that goes before the attributes. */
export function DrawingSvg({ parts, box, width, height, className, label }: DrawingProps) {
  return (
    <svg
      className={className}
      viewBox={box}
      width={width}
      height={height}
      style={{ width, height }}
      fill="currentColor"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      {parts.map(({ d, width: line, cap = "round", matrix }, i) => (
        <path
          key={i}
          d={d}
          transform={matrix && `matrix(${matrix.join(" ")})`}
          {...(line === undefined
            ? { fillRule: "evenodd" as const }
            : {
                fill: "none",
                stroke: "currentColor",
                strokeWidth: line,
                strokeLinecap: cap,
                strokeLinejoin: "round" as const,
              })}
        />
      ))}
    </svg>
  );
}
