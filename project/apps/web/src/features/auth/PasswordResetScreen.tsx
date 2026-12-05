import { useState } from "react";
import { Alert, Button, Center, Paper, PasswordInput, Stack, Text } from "@mantine/core";
import { useLocale } from "../shared/LocaleProvider";
import { AuthenticationApi } from "../../api/authentication";

export default function PasswordResetScreen() {
  const { t } = useLocale();
  const token = new URLSearchParams(window.location.search).get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setError("");
    if (!token) { setError(t("Reset link is invalid or expired.")); return; }
    if (password !== confirmation) { setError(t("Passwords do not match.")); return; }
    setBusy(true);
    try { await AuthenticationApi.resetPassword(token, password); setDone(true); }
    catch (reason) { setError(reason instanceof Error ? reason.message : t("Could not reset password.")); }
    finally { setBusy(false); }
  };
  return <Center mih="100vh" p="md" className="login-page"><Paper withBorder shadow="sm" radius="lg" p="xl" w="100%" maw={420}><Stack>
    <Text component="h1" fz="h2" fw={700}>{t("Set a new password")}</Text>
    {done ? <><Alert color="teal" role="status">{t("Password updated. You can sign in now.")}</Alert><Button component="a" href={import.meta.env.BASE_URL}>{t("Back to sign in")}</Button></> : <>
      <PasswordInput label={t("New password")} value={password} onChange={(event) => setPassword(event.currentTarget.value)} minLength={12} maxLength={128} autoComplete="new-password" required />
      <PasswordInput label={t("Confirm password")} value={confirmation} onChange={(event) => setConfirmation(event.currentTarget.value)} minLength={12} maxLength={128} autoComplete="new-password" required />
      {error && <Alert color="red" role="alert">{t(error)}</Alert>}
      <Button onClick={() => void submit()} loading={busy}>{t("Reset password")}</Button>
    </>}</Stack></Paper></Center>;
}
