import { systemTitle } from "../../config/brand";
import { NavLink, Text, Box } from "@mantine/core";
import { BookOpen, History, LayoutDashboard, Settings, Volume2 } from "lucide-react";
import type { View } from "./types";
import { useLocale } from "../shared/LocaleProvider";
import type { AccessCapabilities } from "../../api";

const items = [
  { view: "workspace", label: "Translate File", icon: LayoutDashboard },
  { view: "history", label: "Translation history", icon: History },
  { view: "changelog", label: "Changelog", icon: Volume2 },
  { view: "settings/users", label: "System Settings", icon: Settings },
] as const;
export default function AppNavigation({
  view,
  isAdmin,
  capabilities,
  onNavigate,
}: {
  view: View;
  isAdmin: boolean;
  capabilities: AccessCapabilities;
  onNavigate: (view: View) => void;
}) {
  const { locale, t } = useLocale();
  const documentationPath =
    locale === "ja"
      ? "/excel-convert-docs/ja/docs/"
      : "/excel-convert-docs/docs/";
  return (
    <Box className="navigation-menu">
      <Text
        className="rail-caption"
        size="xs"
        fw={700}
        c="dimmed"
        tt="uppercase"
        px="sm"
        py="md"
      >
        {t("Workspace")}
      </Text>
      {items.filter(({ view: destination }) => destination === "workspace"
        ? capabilities.createJobs || capabilities.jobs
        : destination === "history" ? capabilities.jobs
          : destination === "settings/users" ? capabilities.systemAdmin || capabilities.systemSettings || capabilities.vocabularyRead
            : true).map(({ view: destination, label, icon: Icon }) => {
        const active = destination === "settings/users" ? view.startsWith("settings/") : view === destination;
        const settingsDestination = capabilities.systemAdmin
          ? "settings/users"
          : capabilities.systemSettings && isAdmin
            ? "settings/access"
            : capabilities.systemSettings
              ? "settings/files"
              : "settings/vocabulary";
        return (
          <NavLink
            key={destination}
            aria-label={t(label)}
            component="button"
            type="button"
            active={active}
            aria-current={active ? "page" : undefined}
            label={t(label)}
            leftSection={<Icon size={19} aria-hidden="true" />}
            onClick={() => onNavigate(destination === "settings/users" ? settingsDestination : destination)}
          />
        );
      })}
      <NavLink
        aria-label={t("Documentation")}
        component="a"
        href={documentationPath}
        label={t("Documentation")}
        leftSection={<BookOpen size={19} aria-hidden="true" />}
      />
      <Box className="nav-note">
        <Text fw={700} size="sm">
          {systemTitle}
        </Text>
        <Text size="xs" mt={4}>
          {t("Your workbook translation workspace")}
        </Text>
      </Box>
    </Box>
  );
}
