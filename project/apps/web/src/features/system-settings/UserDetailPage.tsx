import { type FormEvent, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Group,
  Modal,
  Paper,
  PasswordInput,
  Select,
  Skeleton,
  Stack,
  Switch,
  Text,
  TextInput,
} from "@mantine/core";
import {
  ArrowLeft, Building2, Check, CircleAlert, KeyRound,
  LockKeyhole, Mail, Save, UserRound, X,
} from "lucide-react";
import { useLocale } from "../shared/LocaleProvider";
import { management, type Base, type UserDetail } from "./api";
import { validateManagementField, type ManagementField } from "./validation";

export default function UserDetailPage({
  token,
  userId,
  onBack,
}: {
  token: string;
  userId: string;
  onBack: () => void;
}) {
  const { t } = useLocale();
  const [user, setUser] = useState<Pick<UserDetail, "username" | "enabled" | "hasLocalPassword" | "accessLevel"> | null>(null);
  const [bases, setBases] = useState<Base[]>([]);
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [baseAcronym, setBaseAcronym] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [accessLevel, setAccessLevel] = useState<"ADMINISTRATOR" | "MODERATOR" | "GENERAL">("GENERAL");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [passwordDialog, setPasswordDialog] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSaved, setPasswordSaved] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const [detail, firstPage] = await Promise.all([
        management.user(token, userId),
        management.bases(token, "page=1&pageSize=50"),
      ]);
      const pageCount = Math.ceil(firstPage.total / firstPage.pageSize);
      const remaining = await Promise.all(
        Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
          management.bases(token, `page=${index + 2}&pageSize=50`),
        ),
      );
      return {
        detail,
        bases: [
          ...firstPage.data,
          ...remaining.flatMap((page) => page.data),
        ],
      };
    };
    void load()
      .then(({ detail, bases: availableBases }) => {
        if (!active) return;
        setUser(detail);
        setBases([
          ...new Map(
            [...availableBases, ...(detail.base ? [detail.base] : [])].map((base) => [base.code, base]),
          ).values(),
        ]);
        setUsername(detail.username);
        setFullName(detail.fullName || "");
        setEmail(detail.email || "");
        setBaseAcronym(detail.base?.code ?? null);
        setEnabled(detail.enabled);
        setAccessLevel(detail.accessLevel ?? "GENERAL");
      })
      .catch((reason) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : t("Could not load user."),
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, userId, t]);

  const values: Record<ManagementField, string> = {
    gid: "",
    username,
    fullName,
    email,
    code: "",
    name: "",
    password: "",
  };
  const fieldError = (field: ManagementField) =>
    submitted
      ? t(validateManagementField(field, values[field]) || "") || undefined
      : undefined;
  const save = async () => {
    if (!user || saving) return;
    setSubmitted(true);
    setError("");
    setSaved(false);
    if (
      validateManagementField("username", username) ||
      validateManagementField("fullName", fullName) ||
      (email.trim() && validateManagementField("email", email))
    )
      return;
    setSaving(true);
    try {
      const updated = await management.updateUser(token, userId, {
        username: username.trim(),
        fullName: fullName.trim(),
        email: email.trim() || null,
        baseAcronym,
        enabled,
        accessLevel,
      });
      setUser({ ...user, username: updated.username, enabled: updated.enabled, accessLevel: updated.accessLevel });
      setUsername(updated.username);
      setFullName(updated.fullName || "");
      setEmail(updated.email || "");
      setBaseAcronym(updated.baseAcronym);
      setEnabled(updated.enabled);
      setAccessLevel(updated.accessLevel);
      setSaved(true);
    } catch (reason) {
      if (enabled !== user?.enabled) setEnabled(user?.enabled ?? false);
      setError(
        reason instanceof Error ? reason.message : t("Could not save user."),
      );
    } finally {
      setSaving(false);
    }
  };
  const resetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError("");
    if (newPassword.length < 12 || newPassword.length > 128) {
      setPasswordError(t("Password must contain 12 to 128 characters."));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t("Passwords do not match."));
      return;
    }
    setSaving(true);
    try {
      await management.resetLocalPassword(token, userId, newPassword);
      setPasswordDialog(false);
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSaved(true);
    } catch (reason) {
      setPasswordError(
        reason instanceof Error
          ? reason.message
          : t("Could not reset password."),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack gap="lg" className="settings-user-detail">
      <Button
        variant="subtle"
        leftSection={<ArrowLeft size={16} aria-hidden="true" />}
        onClick={onBack}
        w="fit-content"
      >
        {t("Back to users")}
      </Button>
      <Group justify="space-between">
        <Group gap="md">
        <span className="settings-heading-icon"><UserRound size={24} aria-hidden="true" /></span>
        <Text component="h1" fz="h2" fw={700}>
          {t("Edit user")}
        </Text>
        </Group>
      </Group>
      {error && (
        <Alert color="red" role="alert" icon={<CircleAlert size={18} aria-hidden="true" />}>
          {error}
        </Alert>
      )}
      {saved && (
        <Alert color="teal" role="status" icon={<Check size={18} aria-hidden="true" />}>
          {t("User saved.")}
        </Alert>
      )}
      {loading ? (
        <Stack gap="sm" role="status" aria-busy="true" aria-label={t("Loading")}>
          <Skeleton height={28} width="35%" />
          <Skeleton height={190} />
        </Stack>
      ) : (
        user && (
          <Paper withBorder p="lg" className="settings-panel">
            <Stack gap="lg">
              <Group gap="xs">
                <UserRound size={20} aria-hidden="true" />
                <Text component="h2" fz="lg" fw={650} m={0}>{t("User details")}</Text>
              </Group>
              <div className="settings-form-grid">
              <TextInput
                leftSection={<UserRound size={16} aria-hidden="true" />}
                required
                label={t("Username")}
                value={username}
                maxLength={100}
                error={fieldError("username")}
                onChange={(event) => setUsername(event.currentTarget.value)}
              />
              <TextInput
                leftSection={<UserRound size={16} aria-hidden="true" />}
                required
                label={t("Full name")}
                value={fullName}
                error={fieldError("fullName")}
                onChange={(event) => setFullName(event.currentTarget.value)}
              />
              <TextInput
                className="settings-form-wide"
                leftSection={<Mail size={16} aria-hidden="true" />}
                type="email"
                label={t("Email")}
                value={email}
                maxLength={254}
                error={fieldError("email")}
                onChange={(event) => setEmail(event.currentTarget.value)}
              />
              <Select
                className="settings-form-wide"
                leftSection={<Building2 size={16} aria-hidden="true" />}
                label={t("Base")}
                description={t("Changing the Base takes effect after you save.")}
                clearable
                searchable
                data={bases.map((base) => ({
                  value: base.code,
                  label: base.code,
                }))}
                value={baseAcronym}
                onChange={setBaseAcronym}
              />
              <Select
                className="settings-form-wide"
                label={t("Access level")}
                value={accessLevel}
                data={[
                  { value: "ADMINISTRATOR", label: t("Administrator") },
                  { value: "MODERATOR", label: t("Moderator") },
                  { value: "GENERAL", label: t("General user") },
                ]}
                onChange={(value) => value && setAccessLevel(value as typeof accessLevel)}
              />
              </div>
              <div className="settings-access-row">
              <Switch
                role="switch"
                label={t("Enabled")}
                checked={enabled}
                onChange={(event) => setEnabled(event.currentTarget.checked)}
              />
              </div>
              {passwordSaved && (
                <Alert color="teal" role="status" icon={<Check size={18} aria-hidden="true" />}>
                  {t("Local password reset. The user must sign in again.")}
                </Alert>
              )}
              <Group justify="space-between" wrap="wrap" className="settings-form-actions">
                {user.hasLocalPassword ? (
                  <Button
                    variant="default"
                    leftSection={<KeyRound size={16} aria-hidden="true" />}
                    onClick={() => {
                      setPasswordError("");
                      setPasswordDialog(true);
                    }}
                  >
                    {t("Reset local password")}
                  </Button>
                ) : (
                  <Text size="sm" c="dimmed">
                    {t(
                      "This account password is managed by its identity provider.",
                    )}
                  </Text>
                )}
                <Button leftSection={<Save size={16} aria-hidden="true" />} onClick={() => void save()} loading={saving}>
                  {t("Save changes")}
                </Button>
              </Group>
            </Stack>
          </Paper>
        )
      )}
      <Modal
        opened={passwordDialog}
        onClose={() => {
          if (!saving) {
            setPasswordDialog(false);
            setNewPassword("");
            setConfirmPassword("");
          }
        }}
        title={t("Reset local password")}
        centered
      >
        <form onSubmit={(event) => void resetPassword(event)}>
          <Stack>
            {passwordError && (
              <Alert color="red" role="alert">
                {passwordError}
              </Alert>
            )}
            <Text size="sm" c="dimmed">
              {t("This reset does not reveal the current password.")}
            </Text>
            <PasswordInput
              leftSection={<LockKeyhole size={16} aria-hidden="true" />}
              required
              label={t("New password")}
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              value={newPassword}
              onChange={(event) => setNewPassword(event.currentTarget.value)}
            />
            <PasswordInput
              leftSection={<LockKeyhole size={16} aria-hidden="true" />}
              required
              label={t("Confirm new password")}
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              value={confirmPassword}
              onChange={(event) =>
                setConfirmPassword(event.currentTarget.value)
              }
            />
            <Group justify="end" className="dialog-actions">
              <Button
                type="button"
                variant="default"
                leftSection={<X size={16} aria-hidden="true" />}
                onClick={() => setPasswordDialog(false)}
                disabled={saving}
              >
                {t("Cancel")}
              </Button>
              <Button type="submit" leftSection={<KeyRound size={16} aria-hidden="true" />} loading={saving}>
                {t("Reset password")}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </Stack>
  );
}
