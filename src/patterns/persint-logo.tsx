import type { SVGProps } from "react";
import { cn } from "cn";

const MARK =
  "M13 0h346a13 13 0 0 1 13 13v56a13 13 0 0 1-13 13h-45v243a13 13 0 0 1-13 13h-44a13 13 0 0 1-13-13V82h-116v243a13 13 0 0 1-13 13h-44a13 13 0 0 1-13-13V82H13A13 13 0 0 1 0 69V13A13 13 0 0 1 13 0Z";

/**
 * Persint logo (π mark) in the current text color.
 * Size it by height only (e.g. `h-6`); the width follows the aspect ratio.
 * There is no full wordmark variant: compose the mark with text in the app,
 * like the persint.ai landing header does.
 */
export function PersintLogo({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 372 338"
      fill="currentColor"
      role="img"
      aria-label="Persint"
      preserveAspectRatio="xMinYMid meet"
      className={cn("h-5 w-auto shrink-0", className)}
      {...props}
    >
      <path d={MARK} />
    </svg>
  );
}
