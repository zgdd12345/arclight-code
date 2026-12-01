import type { SVGProps } from "react";

export function ArclightMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} viewBox="8 8 48 48" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M14 11h18v42H14a6 6 0 0 1-6-6V17a6 6 0 0 1 6-6Zm0 15 6 6-6 6 4 4 10-10-10-10ZM38 11h12a6 6 0 0 1 6 6v11H38ZM38 34h18v13a6 6 0 0 1-6 6H38Z"
        fill="currentColor"
        fillRule="evenodd"
      />
    </svg>
  );
}
