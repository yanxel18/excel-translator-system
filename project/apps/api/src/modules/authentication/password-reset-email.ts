type EmailLanguage = "en" | "ja" | "zh";

const labels: Record<EmailLanguage, { action: string; footer: string }> = {
  en: { action: "Reset password", footer: "This link is personal. Please do not forward this email." },
  ja: { action: "パスワードを再設定", footer: "このリンクは本人専用です。このメールを転送しないでください。" },
  zh: { action: "重置密码", footer: "此链接仅供本人使用，请勿转发此邮件。" },
};

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export function renderPasswordResetEmail(
  language: EmailLanguage,
  subject: string,
  body: string,
  resetUrl: string,
  name: string,
  systemTitle: string,
): { subject: string; text: string; html: string } {
  const parsed = new URL(resetUrl);
  if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Invalid password reset URL.");
  const replace = (value: string) => value.split("{{resetUrl}}").join(resetUrl).split("{{name}}").join(name);
  const renderedSubject = replace(subject);
  const text = replace(body);
  const action = `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:26px 0"><tr><td bgcolor="#1768d3" style="border-radius:10px"><a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:15px 25px;color:#ffffff;font-family:Arial,sans-serif;font-size:15px;font-weight:700;line-height:20px;text-decoration:none">${escapeHtml(labels[language].action)} &rarr;</a></td></tr></table>`;
  const content = body.split("{{resetUrl}}")
    .map((part) => escapeHtml(part.split("{{name}}").join(name)).replace(/\r\n|\r|\n/g, "<br>"))
    .join(action);
  const html = `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(renderedSubject)}</title></head>
<body style="margin:0;padding:0;background:#f1f5fa;color:#24354b;font-family:Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f1f5fa"><tr><td align="center" style="padding:36px 16px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px">
<tr><td style="padding:0 4px 18px;color:#3e5875;font-size:13px;font-weight:700;letter-spacing:1px">${escapeHtml(systemTitle)}</td></tr>
<tr><td style="background:#ffffff;border:1px solid #dce6f1;border-radius:16px;padding:34px 32px">
<div style="width:42px;height:4px;background:#1768d3;border-radius:4px;margin-bottom:22px"></div>
<h1 style="margin:0 0 20px;color:#122944;font-size:26px;line-height:34px;font-weight:700">${escapeHtml(renderedSubject)}</h1>
<div style="color:#40536d;font-size:15px;line-height:24px;overflow-wrap:anywhere">${content}</div>
</td></tr><tr><td style="padding:20px 4px 0;color:#60748b;font-size:12px;line-height:19px">${escapeHtml(labels[language].footer)}</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: renderedSubject, text, html };
}
