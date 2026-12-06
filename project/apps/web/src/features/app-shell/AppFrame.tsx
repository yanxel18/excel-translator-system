import { useEffect, useState, type ReactNode } from "react";
import { useMediaQuery } from "@mantine/hooks";
import { AppShell, Box, Skeleton } from "@mantine/core";
import type { View } from "./types";
import AppHeader from "./AppHeader";
import AppNavigation from "./AppNavigation";
import MaintenanceNotice from "./MaintenanceNotice";
import { AccountControls } from "./ShellControls";
import ApiService from "../../api";
import { useLocale } from "../shared/LocaleProvider";
import type { UserProfile } from "../../api";
import type { AccessCapabilities } from "../../api";

const footerCompany = import.meta.env.VITE_FOOTER_COMPANY?.trim() || "Rimuru Company";

export default function AppFrame({
  isAdmin,
  capabilities,
  view,
  onNavigate,
  onSignOut,
  signOutPending,
  routePending,
  mobileOpen,
  onToggleMobile,
  onCloseMobile,
  children,
  token,
  unreadCount,
  onOpenNotification,
  profile,
  profileLoading,
  profileLoadError,
}: {
  isAdmin: boolean;
  capabilities: AccessCapabilities;
  profile: UserProfile | null;
  profileLoading: boolean;
  profileLoadError: boolean;
  onOpenNotification: (id?: string) => void;
  token: string;
  unreadCount: number;
  view: View;
  onNavigate: (view: View) => void;
  onSignOut: () => void;
  signOutPending: boolean;
  routePending: boolean;
  mobileOpen: boolean;
  onToggleMobile: () => void;
  onCloseMobile: () => void;
  children: ReactNode;
}) {
  const { t } = useLocale();
  const desktop = useMediaQuery("(min-width: 48em)");
  const [railHidden, setRailHidden] = useState(false);
  const [year, setYear] = useState<number | null>(null);
  const [yearUnavailable, setYearUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    const loadSystemYear = async () => {
      try {
        const info = await ApiService.getSystemInfo();
        if (active) {
          setYear(info.year);
          setYearUnavailable(false);
        }
      } catch {
        if (active) setYearUnavailable(true);
      }
    };

    void loadSystemYear();
    const interval = window.setInterval(() => void loadSystemYear(), 300_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  return (
    <AppShell
      data-mobile-navigation={mobileOpen ? "open" : "closed"}
      header={{ height: 68 }}
      navbar={{
        width: 232,
        breakpoint: "sm",
        collapsed: { mobile: !mobileOpen, desktop: railHidden },
      }}
      padding="md"
    >
      <AppShell.Header className="app-header">
        <AppHeader
          routePending={routePending}
          onHome={() => {
            onNavigate("workspace");
            onCloseMobile();
          }}
          token={token}
          unreadCount={unreadCount}
          showNotifications={capabilities.notices}
          navigationOpen={desktop ? !railHidden : mobileOpen}
          onToggleNavigation={desktop ? () => setRailHidden((hidden) => !hidden) : onToggleMobile}
          onOpenNotifications={(id) => {
            onOpenNotification(id);
            onCloseMobile();
          }}
        />
      </AppShell.Header>
      <AppShell.Navbar id="app-navigation" p="xs" className="navigation-rail">
        <AppNavigation
          view={view}
          isAdmin={isAdmin}
          capabilities={capabilities}
          onNavigate={(destination) => {
            onNavigate(destination);
            onCloseMobile();
          }}
        />
        <AccountControls
          profile={profile}
          profileLoading={profileLoading}
          profileLoadError={profileLoadError}
          onNavigate={(destination) => {
            onNavigate(destination);
            onCloseMobile();
          }}
          onSignOut={onSignOut}
          signOutPending={signOutPending}
        />
      </AppShell.Navbar>
      <AppShell.Main>
        <Box className="main-content">
          {capabilities.notices && <MaintenanceNotice token={token} />}
          {children}
          {routePending && (
            <Box className="route-transition-overlay" aria-hidden="true">
              <Skeleton height={28} width="38%" />
              <Skeleton height={92} mt="md" />
              <Skeleton height={180} mt="md" />
            </Box>
          )}
        </Box>
        <footer className="app-footer" role="contentinfo">
          {t("Translation System")} {footerCompany} ©{" "}
          {year ?? (yearUnavailable ? t("Year unavailable") : "…")}
        </footer>
      </AppShell.Main>
    </AppShell>
  );
}
