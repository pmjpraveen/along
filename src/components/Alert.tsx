import { ReactNode, useEffect, useState } from "react";

import { CircleAlert, CircleCheck, CircleX, Info } from "../icons";
import { color } from "../theme/tokens";
import { ErrorBanner } from "./ErrorBanner";

export type AlertVariant = "neutral" | "positive" | "negative" | "warning" | "critical";

// The alert icons: a filled disc with a glyph in the variant's colours (Lucide's circle icons, filled so the disc is solid).
// "critical" is the banner's icon: a white disc with a red exclamation mark, for use on the red background.
export function AlertIcon({ variant, size = 32 }: { variant: AlertVariant; size?: number }) {
  const fill = { neutral: color.charcoal, positive: color.positive, negative: color.alarmRed, warning: color.warning, critical: color.paper }[variant];
  const mark = variant === "critical" ? color.alarmRed : variant === "warning" ? color.obsidian : color.paper;
  const Glyph = { neutral: Info, positive: CircleCheck, negative: CircleX, warning: CircleAlert, critical: CircleAlert }[variant];
  return <Glyph size={size} color={mark} fill={fill} strokeWidth={2} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
}

type Props = {
  variant?: AlertVariant;
  title?: string;                       // bold first line
  children: ReactNode;
  actionLabel?: string; onAction?: () => void;
  onDismiss?: () => void;
  persist?: boolean;                    // an error that stays on the page until the problem is dealt with (a failed load that offers Retry)
  inline?: boolean;                     // a check on what was typed: the banner sits in the page, not over it
  onClose?: () => void;                 // the banner has closed; clear the message so the same one can show again
};

const KIND = { neutral: "info", positive: "positive", negative: "negative", warning: "warning", critical: "negative" } as const;

// Alert from the design system: every one is the solid banner (ErrorBanner) in its kind's colour. A failed action floats over the screen;
// a failed load or a check on what was typed sits in the page. Errors and warnings close themselves unless `persist`, or unless they ask
// for something (an action or a title); "critical" stays until the problem is dealt with.
export function Alert({ variant = "neutral", title, children, actionLabel, onAction, onDismiss, persist, inline, onClose }: Props) {
  // A new message shows again after an earlier one has closed.
  const [gone, setGone] = useState(false);
  useEffect(() => setGone(false), [variant, children, persist, inline]);
  if (gone) return null;

  const plainError = (variant === "negative" || variant === "warning") && !title && !actionLabel && !onDismiss;
  const timed = plainError && !persist;
  const close = () => { setGone(true); onClose?.(); };
  return (
    <ErrorBanner kind={KIND[variant]} title={title} actionLabel={actionLabel} onAction={onAction} timed={timed}
      floating={timed && variant === "negative" && !inline}
      onClose={timed ? close : variant === "critical" ? undefined : onDismiss}>{children}</ErrorBanner>
  );
}
