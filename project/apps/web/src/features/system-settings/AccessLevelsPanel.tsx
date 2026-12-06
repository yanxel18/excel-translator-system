import { useEffect, useState } from "react";
import { Alert, Button, Checkbox, Group, Paper, Stack, Switch, Table, Text } from "@mantine/core";
import { ShieldCheck } from "lucide-react";
import { ApiError, request } from "../../api/client";
import { useLocale } from "../shared/LocaleProvider";

const capabilities = [
  ["createJobs", "Create translation jobs", "Upload and start a translation."],
  ["jobs", "Access translation jobs", "View, preview, download, and delete only the user's own jobs."],
  ["vocabularyRead", "View vocabulary", "Read groups allowed by the sharing setting and Base scope."],
  ["vocabularyCreate", "Create vocabulary groups", "Create groups owned by the signed-in user."],
  ["vocabularyEdit", "Edit or delete vocabulary", "Administrators can edit all groups. Other roles are limited to non-administrator groups in their own Base."],
  ["systemAdmin", "Manage users and Bases", "Manage user accounts and Bases when enabled for the role."],
  ["systemSettings", "Configure system settings", "Configure sign-in, file, maintenance, and email settings. Only administrators can change access policy."],
  ["profile", "Update own profile", "Edit the signed-in user's own profile."],
  ["notices", "Read notices and notifications", "Read active notices and personal notifications."],
] as const;
const levels = ["ADMINISTRATOR", "MODERATOR", "GENERAL"] as const;
type Capability = (typeof capabilities)[number][0];
type Level = (typeof levels)[number];
type Policy = {
  version: number;
  roles: Record<Level, Record<Capability, boolean>>;
  vocabularySharingAcrossBases: boolean;
};

const labels: Record<string, string> = {
  ADMINISTRATOR: "Administrator",
  MODERATOR: "Moderator",
  GENERAL: "General user",
};

export default function AccessLevelsPanel({ token }: { token: string }) {
  const { t } = useLocale();
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    request<Policy>("/admin/access-policy", {}, token)
      .then((value) => { if (active) setPolicy(value); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Could not load access policy."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  const setCapability = (level: Level, capability: Capability, checked: boolean) => {
    if (!policy) return;
    setPolicy({ ...policy, roles: { ...policy.roles, [level]: { ...policy.roles[level], [capability]: checked } } });
    setMessage("");
  };

  const save = async () => {
    if (!policy) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const next = await request<Policy>("/admin/access-policy", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(policy),
      }, token);
      setPolicy(next);
      setMessage("Access policy saved and audited.");
    } catch (cause) {
      setError(cause instanceof ApiError && cause.status === 409
        ? "The policy changed in another session. Reload this panel before saving again."
        : cause instanceof Error ? cause.message : "Could not save access policy.");
    } finally {
      setSaving(false);
    }
  };

  const title = t("Access levels");
  const description = t("Configure role capabilities. Resource ownership and Base boundaries are always enforced by the API.");
  const lockedReason = t("Required so an administrator can restore access settings.");

  return (
    <Paper withBorder p="lg" className="settings-panel">
      <Stack gap="md">
        <div className="settings-section-heading">
          <Group gap="xs" wrap="nowrap" align="center">
            <span className="access-levels-title-icon"><ShieldCheck size={20} aria-hidden="true" /></span>
            <Text component="h2" fz="xl" fw={700} m={0}>{title}</Text>
          </Group>
          <Text size="sm" c="dimmed" mt={4}>{description}</Text>
        </div>
        {error && <Alert color="red" role="alert">{t(error)}</Alert>}
        {message && <Alert color="green" role="status">{t(message)}</Alert>}
        {loading ? <Text role="status">{t("Loading access policy…")}</Text> : policy && <>
          <Paper withBorder p="md">
            <Stack gap="xs">
              <Switch
                checked={policy.vocabularySharingAcrossBases}
                disabled={saving}
                onChange={(event) => setPolicy({ ...policy, vocabularySharingAcrossBases: event.currentTarget.checked })}
                label={t("Share vocabulary across Bases")}
                description={t("When off, non-administrators can read vocabulary from their own Base only. Moderators still cannot view administrator-owned groups.")}
              />
            </Stack>
          </Paper>
          <Paper withBorder className="settings-table-scroll" role="region" aria-label={title} tabIndex={0}>
            <Table striped withTableBorder withColumnBorders>
              <Table.Thead><Table.Tr>
                <Table.Th>{t("Capability and scope")}</Table.Th>
                {levels.map((level) => <Table.Th key={level}>{t(labels[level])}</Table.Th>)}
              </Table.Tr></Table.Thead>
              <Table.Tbody>
                {capabilities.map(([capability, name, scope]) => <Table.Tr key={capability}>
                  <Table.Th scope="row"><Text fw={600}>{t(name)}</Text><Text size="xs" c="dimmed">{t(scope)}</Text></Table.Th>
                  {levels.map((level) => {
                    const locked = level === "ADMINISTRATOR" && (capability === "systemAdmin" || capability === "systemSettings");
                    return <Table.Td key={level}>
                      <Checkbox
                        aria-label={`${t(labels[level])}: ${t(name)}`}
                        checked={policy.roles[level][capability]}
                        disabled={loading || saving || locked}
                        onChange={(event) => setCapability(level, capability, event.currentTarget.checked)}
                        description={locked ? lockedReason : undefined}
                      />
                    </Table.Td>;
                  })}
                </Table.Tr>)}
              </Table.Tbody>
            </Table>
          </Paper>
          <Group justify="flex-end"><Button onClick={save} loading={saving} disabled={!policy || loading}>{t("Save access policy")}</Button></Group>
        </>}
      </Stack>
    </Paper>
  );
}
