import {
  BadRequestException,
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import nodemailer from "nodemailer";
import { PrismaService } from "../persistence/prisma.service";
import { choice, requiredEmail, requiredText, strictObject } from "../../common/management-validation";
import { renderPasswordResetEmail } from "./password-reset-email";

type EmailLanguage = "en" | "ja" | "zh";
type EmailTemplate = { subject: string; body: string };
type EmailTemplates = Record<EmailLanguage, EmailTemplate>;
const defaultTemplates: EmailTemplates = {
  en: { subject: "Reset your password", body: "Hello {{name}},\n\nUse this link to reset your password within 30 minutes:\n{{resetUrl}}\n\nIf you did not request this, you can ignore this email." },
  ja: { subject: "パスワードの再設定", body: "{{name}} さん\n\n30分以内に次のリンクからパスワードを再設定してください。\n{{resetUrl}}\n\nこのメールに心当たりがない場合は、そのまま破棄してください。" },
  zh: { subject: "重置您的密码", body: "{{name}}，您好：\n\n请在 30 分钟内使用以下链接重置密码：\n{{resetUrl}}\n\n如果您没有请求重置密码，请忽略此邮件。" },
};

@Injectable()
export class EmailSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  private key() {
    const secret = process.env.SMTP_ENCRYPTION_KEY || process.env.JWT_SECRET;
    if (!secret) throw new ServiceUnavailableException("Email encryption is unavailable.");
    return createHash("sha256").update(secret).digest();
  }

  private encrypt(value: string) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key(), iv);
    const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
    return `v1:${iv.toString("base64url")}:${cipher.getAuthTag().toString("base64url")}:${encrypted.toString("base64url")}`;
  }

  private decrypt(value: string | null) {
    if (!value) return "";
    const [version, ivText, tagText, bodyText] = value.split(":");
    if (version !== "v1" || !ivText || !tagText || !bodyText)
      throw new ServiceUnavailableException("Saved email credentials cannot be read.");
    try {
      const decipher = createDecipheriv("aes-256-gcm", this.key(), Buffer.from(ivText, "base64url"));
      decipher.setAuthTag(Buffer.from(tagText, "base64url"));
      return Buffer.concat([decipher.update(Buffer.from(bodyText, "base64url")), decipher.final()]).toString("utf8");
    } catch {
      throw new ServiceUnavailableException("Saved email credentials cannot be read.");
    }
  }

  private async raw() {
    return this.prisma.smtpSettings.findUnique({ where: { id: "default" } });
  }

  async get() {
    const value = await this.raw();
    return {
      enabled: value?.enabled ?? false,
      host: value?.host ?? "",
      port: value?.port ?? 587,
      secure: value?.secure ?? false,
      username: value?.username ?? "",
      fromAddress: value?.fromAddress ?? "",
      fromName: value?.fromName ?? "",
      hasPassword: Boolean(value?.passwordCiphertext),
      templates: (value?.templates ?? defaultTemplates) as EmailTemplates,
    };
  }

  private validateTemplates(input: unknown): EmailTemplates {
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw new BadRequestException("Email templates are required.");
    const source = strictObject(input, ["en", "ja", "zh"]);
    const templates = {} as EmailTemplates;
    for (const language of ["en", "ja", "zh"] as const) {
      const item = strictObject(source[language], ["subject", "body"]);
      templates[language] = {
        subject: requiredText(item.subject, `${language} subject`, 200),
        body: requiredText(item.body, `${language} message`, 4000),
      };
      if (!templates[language].body.includes("{{resetUrl}}"))
        throw new BadRequestException(`The ${language} email template must include {{resetUrl}}.`);
    }
    return templates;
  }

  async update(value: unknown) {
    const input = strictObject(value, ["enabled", "host", "port", "secure", "username", "password", "clearPassword", "fromAddress", "fromName", "templates"]);
    if (typeof input.enabled !== "boolean" || typeof input.secure !== "boolean")
      throw new BadRequestException("Email enabled and secure values must be true or false.");
    if (typeof input.port !== "number" || !Number.isInteger(input.port) || input.port < 1 || input.port > 65535)
      throw new BadRequestException("SMTP port must be between 1 and 65535.");
    const host = requiredText(input.host, "SMTP host", 255);
    const fromAddress = requiredEmail(input.fromAddress);
    const fromName = input.fromName === undefined || input.fromName === "" ? "" : requiredText(input.fromName, "Sender name", 100);
    const username = input.username === null || input.username === "" ? null : requiredText(input.username, "SMTP username", 254);
    if (input.clearPassword !== undefined && typeof input.clearPassword !== "boolean")
      throw new BadRequestException("clearPassword must be true or false.");
    const existing = await this.raw();
    let passwordCiphertext = existing?.passwordCiphertext ?? null;
    if (input.clearPassword) passwordCiphertext = null;
    if (input.password !== undefined && input.password !== "") {
      if (typeof input.password !== "string" || input.password.length > 1024)
        throw new BadRequestException("SMTP password is too long.");
      passwordCiphertext = this.encrypt(input.password);
    }
    if (input.enabled && username && !passwordCiphertext)
      throw new BadRequestException("Enter an SMTP password before enabling email.");
    if (input.enabled && !input.templates)
      throw new BadRequestException("Email templates are required before enabling email.");
    const templates = input.templates === undefined
      ? ((existing?.templates ?? defaultTemplates) as EmailTemplates)
      : this.validateTemplates(input.templates);
    await this.prisma.smtpSettings.upsert({
      where: { id: "default" },
      create: { id: "default", enabled: input.enabled, host, port: input.port, secure: input.secure, username, passwordCiphertext, fromAddress, fromName, templates: templates as any },
      update: { enabled: input.enabled, host, port: input.port, secure: input.secure, username, passwordCiphertext, fromAddress, fromName, templates: templates as any },
    });
    return this.get();
  }

  private async transporter() {
    const settings = await this.raw();
    if (!settings?.enabled || !settings.host || !settings.fromAddress)
      throw new ServiceUnavailableException("Password recovery email is not configured.");
    const password = this.decrypt(settings.passwordCiphertext);
    return { settings, transporter: nodemailer.createTransport({
      host: settings.host,
      port: settings.port,
      secure: settings.secure,
      requireTLS: !settings.secure,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      ...(settings.username ? { auth: { user: settings.username, pass: password } } : {}),
    }) };
  }

  async sendTest(recipientValue: unknown) {
    const to = requiredEmail(recipientValue);
    const { settings, transporter } = await this.transporter();
    try {
      await transporter.verify();
      await transporter.sendMail({ from: { address: settings.fromAddress, name: settings.fromName || settings.fromAddress }, to, subject: "Excel Translator email settings test", text: "Email delivery is configured correctly." });
    } catch (error) {
      const smtp = error && typeof error === "object" ? error as { code?: unknown; responseCode?: unknown } : {};
      if (smtp.code === "EAUTH" || smtp.responseCode === 535) {
        const message = smtp.responseCode === 535
          ? "SMTP authentication failed (535). Check the username, password, and your email provider's authentication requirements."
          : "SMTP authentication failed. Check the username, password, and your email provider's authentication requirements.";
        throw new BadGatewayException(message);
      }
      if (["ECONNECTION", "ETIMEDOUT", "ESOCKET", "EDNS"].includes(String(smtp.code)))
        throw new BadGatewayException("Could not connect to the SMTP server. Check the host, port, and network connection.");
      throw new BadGatewayException("The SMTP server could not send the test email. Check your email settings and try again.");
    }
    return { sent: true };
  }

  async sendPasswordReset(to: string, languageValue: unknown, resetUrl: string, name: string) {
    const language = choice(languageValue, ["en", "ja", "zh"] as const, "email language") as EmailLanguage;
    const { settings, transporter } = await this.transporter();
    const templates = (settings.templates ?? defaultTemplates) as EmailTemplates;
    const template = templates[language] ?? defaultTemplates[language];
    const systemTitle = process.env.VITE_SYSTEM_TITLE?.trim() || "Excel Translator";
    const message = renderPasswordResetEmail(language, template.subject, template.body, resetUrl, name || to, systemTitle);
    await transporter.sendMail({
      from: { address: settings.fromAddress, name: settings.fromName || settings.fromAddress },
      to,
      ...message,
    });
  }
}
