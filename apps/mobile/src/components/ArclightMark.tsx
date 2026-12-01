import type { ColorValue } from "react-native";
import Svg, { Path } from "react-native-svg";
import { withUniwind } from "uniwind";

const ThemedPath = withUniwind(Path);

export function ArclightMark(props: {
  readonly height: number;
  readonly color?: ColorValue;
  readonly colorClassName?: string;
}) {
  const aspectRatio = 48 / 42;
  return (
    <Svg
      accessible={false}
      height={props.height}
      width={props.height * aspectRatio}
      viewBox="8 11 48 42"
    >
      <ThemedPath
        d="M14 11h18v42H14a6 6 0 0 1-6-6V17a6 6 0 0 1 6-6Zm0 15 6 6-6 6 4 4 10-10-10-10ZM38 11h12a6 6 0 0 1 6 6v11H38ZM38 34h18v13a6 6 0 0 1-6 6H38Z"
        color={props.color}
        colorClassName={props.colorClassName}
        fill="currentColor"
        fillRule="evenodd"
      />
    </Svg>
  );
}
