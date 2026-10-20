import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

/**
 * Toasts wear the brand: one rounded panel taken from the app's own background,
 * the shared panel shadow and an edge tinted with the message kind, in both
 * themes. Every colour comes from an existing semantic token, so dark mode and
 * Arabic right-to-left follow automatically and no wording changes.
 */
const toastClassNames = {
  toast:
    "group toast items-start! rounded-[var(--radius-xl)]! border! bg-background! text-foreground! shadow-[var(--panel-shadow)]! text-sm! font-medium!",
  title: "text-[0.9375rem]! leading-snug! font-semibold!",
  description: "text-[0.8125rem]! leading-relaxed! text-muted-foreground!",
  actionButton:
    "bg-primary! text-primary-foreground! rounded-lg! h-7! px-3! text-xs! font-semibold!",
  cancelButton: "bg-muted! text-muted-foreground! rounded-lg! h-7! px-3! text-xs!",
  closeButton: "bg-background! text-foreground! border-border! rounded-full!",
  /* The kind stays readable through the icon and the tinted edge. */
  success:
    "border-[color-mix(in_oklab,var(--success)_55%,var(--border))]! [&_[data-icon]]:text-[var(--success)]!",
  error:
    "border-[color-mix(in_oklab,var(--destructive)_55%,var(--border))]! [&_[data-icon]]:text-[var(--destructive)]!",
  warning:
    "border-[color-mix(in_oklab,var(--warning)_55%,var(--border))]! [&_[data-icon]]:text-[var(--warning)]!",
  info: "border-[color-mix(in_oklab,var(--primary)_45%,var(--border))]! [&_[data-icon]]:text-[var(--primary)]!",
} as const;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group [--normal-border:var(--border)]!"
      toastOptions={{ classNames: toastClassNames }}
      {...props}
    />
  );
};

export { Toaster };
