// The choices of the question that is asked now.
import type { StepProps } from "./Join";
import { JoinClasses, JoinSides, JoinWeapons } from "./JoinChoices";
import { JoinStart } from "./JoinStart";

export function JoinChoiceStep(props: StepProps) {
  switch (props.view.step) {
    case "side":
      return <JoinSides {...props} />;
    case "class":
      return <JoinClasses {...props} />;
    case "weapon":
      return <JoinWeapons {...props} />;
    case "start":
      return <JoinStart {...props} />;
  }
}
