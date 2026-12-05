import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ChevronDown, UserRound, ShieldCheck, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";

export type NavigationItem = { to: string; label: string; icon: LucideIcon; hash?: string; count?: number; active?: boolean };

/** Shared presentation only: authentication, permissions and actions stay in AppHeader. */
export function SignedInNavigation({ mainLinks, adminLinks, accountLinks, bell, language, help, modeSwitch, signOut, modeLabel, menuIcon: MenuIcon = UserRound, menuLabel, menuName, menuInitials }: {
  mainLinks: NavigationItem[];
  adminLinks: NavigationItem[];
  accountLinks: NavigationItem[];
  bell: ReactNode;
  language: ReactNode;
  help: ReactNode;
  modeSwitch: ReactNode;
  signOut: ReactNode;
  modeLabel?: string;
  menuIcon?: LucideIcon;
  menuLabel?: string;
  /** The signed-in person's name, shown at the top of the menu. */
  menuName?: string;
  /** Their initials, shown on the menu button instead of an icon. */
  menuInitials?: string;
}) {
  const { t, i18n } = useTranslation();
  const dir = i18n.language.startsWith("ar") ? "rtl" : "ltr";
  const adminCount = adminLinks.reduce((sum, link) => sum + (link.count ?? 0), 0);
  return <>
    <header className="app-header sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur" dir={dir}>
      <div className="mx-auto grid h-16 max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 sm:px-5 lg:flex lg:gap-6">
        <div className="min-w-0 lg:shrink-0"><Logo className="max-w-full" /></div>
        <nav aria-label={t("nav.explore")} className="hidden min-w-0 flex-1 items-center gap-1 lg:flex">
          {mainLinks.map(link => <Button asChild key={`${link.to}${link.hash ?? ""}`} variant={link.active ? "secondary" : "ghost"} className={`min-h-11 px-3 text-sm ${link.active ? "text-primary" : "text-muted-foreground"}`}>
            <Link to={link.to} hash={link.hash} aria-current={link.active ? "page" : undefined}>{link.label}{(link.count ?? 0) > 0 && <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{link.count}</span>}</Link>
          </Button>)}
        </nav>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2 lg:ms-auto">
          {adminLinks.length > 0 && <DropdownMenu dir={dir}>
            <DropdownMenuTrigger asChild><Button variant="ghost" className="relative min-h-11 gap-1 px-2 text-sm" aria-label={t("nav.admin")}>
              <ShieldCheck className="size-4 shrink-0" /><span>{t("nav.admin")}</span><ChevronDown className="hidden size-3 sm:block" />
              {adminCount > 0 && <span className="absolute end-0 top-0 size-2 rounded-full bg-destructive" aria-hidden />}
            </Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8} className="w-[min(280px,calc(100vw-24px))] p-2">
              {adminLinks.map(link => <MenuLink key={link.to} link={link} />)}
            </DropdownMenuContent>
          </DropdownMenu>}
          {bell}
          <DropdownMenu dir={dir}>
            <DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="size-11 shrink-0 rounded-full bg-secondary text-sm font-semibold" aria-label={menuLabel ?? t("contact.cat_account")} title={menuName || menuLabel || t("contact.cat_account")}>{menuInitials ? menuInitials : <MenuIcon className="size-5" />}</Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8} className="app-account-menu w-[min(288px,calc(100vw-24px))] p-2">
              {menuName && <p className="truncate px-3 pt-2 text-sm font-semibold">{menuName}</p>}
              {modeLabel && <p className="px-3 py-2 text-sm font-semibold text-primary">{modeLabel}</p>}
               {accountLinks.map(link => <MenuLink key={link.to} link={link} />)}
              {help && <div className="app-menu-help">{help}</div>}
              {(modeLabel || accountLinks.length > 0 || help) && <DropdownMenuSeparator />}
              <div className="px-2 py-2"><p className="mb-2 text-xs font-medium text-muted-foreground">{t("common.language")}</p>{language}</div>
              {(modeSwitch || signOut) && <DropdownMenuSeparator />}
              {modeSwitch}
              {signOut}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
    <nav className={`app-bottom-nav fixed inset-x-0 bottom-0 z-40 grid ${mainLinks.length === 3 ? "grid-cols-3" : "grid-cols-4"} border-t border-border bg-background/95 px-2 backdrop-blur lg:hidden`} aria-label={t("nav.explore")} dir={dir}>
      {mainLinks.map(link => <Button asChild key={`${link.to}${link.hash ?? ""}`} variant="ghost" className={`h-16 min-w-0 flex-col gap-1 rounded-none px-1 py-2 ${link.active ? "text-primary" : "text-muted-foreground"}`}>
        <Link to={link.to} hash={link.hash} aria-current={link.active ? "page" : undefined}><span className="relative"><link.icon className="size-5 shrink-0" />{(link.count ?? 0) > 0 && <span className="absolute -end-4 -top-1 min-w-4 rounded-full bg-primary px-1 text-[10px] leading-4 text-primary-foreground">{link.count}</span>}</span><span className="flex min-h-7 w-full items-center justify-center whitespace-normal text-center text-[11px] leading-tight">{link.label}</span></Link>
      </Button>)}
    </nav>
  </>;
}

function MenuLink({ link }: { link: NavigationItem }) {
  return <DropdownMenuItem asChild className="min-h-11 gap-3 px-3 py-2">
    <Link to={link.to} hash={link.hash} aria-current={link.active ? "page" : undefined} className={link.active ? "bg-secondary text-primary" : ""}>
      <link.icon className="size-4 shrink-0" /><span className="min-w-0 flex-1 whitespace-normal">{link.label}</span>
      {(link.count ?? 0) > 0 && <span className="shrink-0 rounded-full bg-destructive px-2 text-xs font-semibold leading-5 text-destructive-foreground">{link.count}</span>}
    </Link>
  </DropdownMenuItem>;
}