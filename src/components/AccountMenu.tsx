import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarCheck, LifeBuoy, LogOut, PlugZap, ShieldCheck, UserRound } from "lucide-react";
import { getProfile } from "@/lib/profiles.functions";
import { useMyRoles } from "@/hooks/useMyRoles";
import { useSignOut } from "@/hooks/useSignOut";
import { isAdminRole } from "@/lib/admin-navigation";
import { initialsOf } from "@/lib/initials";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** The person's initials in a round button; the menu reaches profile, bookings, hosting, help and sign out in one tap. */
export function AccountMenu() {
  const { t, i18n } = useTranslation();
  const dir = i18n.language.startsWith("ar") ? "rtl" : "ltr";
  const profileFn = useServerFn(getProfile);
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: () => profileFn() });
  const { data: roles } = useMyRoles();
  const isHost = roles?.includes("host") ?? false;
  const signOut = useSignOut();
  const name = profile?.full_name?.trim() ?? "";
  const item = "min-h-11 gap-3 px-3";
  return (
    <DropdownMenu dir={dir}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" className="size-11 shrink-0 rounded-full bg-secondary text-sm font-semibold" aria-label={t("account_modes.account")} title={name || t("account_modes.account")}>
          {initialsOf(name) || <UserRound className="size-5" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-[min(288px,calc(100vw-24px))] p-2">
        {name && <p className="truncate px-3 py-2 text-sm font-semibold">{name}</p>}
        <DropdownMenuItem asChild className={item}><Link to="/app/profile"><UserRound className="size-4" />{t("profile.title")}</Link></DropdownMenuItem>
        <DropdownMenuItem asChild className={item}><Link to="/app/history"><CalendarCheck className="size-4" />{t("nav.bookings")}</Link></DropdownMenuItem>
        <DropdownMenuItem asChild className={item}><Link to={isHost ? "/host" : "/host/new"}><PlugZap className="size-4" />{isHost ? t("nav.switch_to_host") : t("account_modes.first_charger")}</Link></DropdownMenuItem>
        {isAdminRole(roles) && <DropdownMenuItem asChild className={item}><Link to="/admin"><ShieldCheck className="size-4" />{t("nav.admin")}</Link></DropdownMenuItem>}
        <DropdownMenuItem asChild className={item}><Link to="/support"><LifeBuoy className="size-4" />{t("nav.contact")}</Link></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()} className={`${item} text-destructive focus:text-destructive`}><LogOut className="size-4" />{t("auth.sign_out")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
