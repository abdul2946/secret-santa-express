import nodemailer from "nodemailer";

// Hosting dashboards keep quotes pasted from .env literally, so strip them.
const env = (key: string) => process.env[key]?.trim().replace(/^(["'])(.*)\1$/, "$2");
const user = env("SMTP_USER"); // the Gmail address
const pass = env("SMTP_PASS")?.replace(/\s/g, ""); // a Google App Password (Google shows it with spaces), not the account password
if (!user || !pass) throw new Error("SMTP_USER and SMTP_PASS must be set to send password emails");
// Gmail rewrites any other sender address to the account's own, so only the display name is configurable.
const from = { name: env("MAIL_FROM_NAME") || "Secret Santa", address: user };
// Short timeouts: Nodemailer's defaults (up to minutes) outlast the host's gateway, which then answers 504 instead of the real error.
const transport = nodemailer.createTransport({
	service: "gmail",
	auth: { user, pass },
	connectionTimeout: 10_000,
	greetingTimeout: 10_000,
	socketTimeout: 20_000,
});

// The frontend's address, for the sign-in button (CORS_ORIGIN can be "*", so it can't be reused here).
const loginUrl = `${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}/login`;

const escapeHtml = (s: string) =>
	s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Colours are the frontend theme (secret-santa-react/src/styles.css) converted from oklch, which email clients don't support.
const theme = {
	foreground: "#090b0c",
	mutedForeground: "#67787c",
	muted: "#f1f3f3",
	border: "#e3e7e8",
	primary: "#d01c29",
	primarySoft: "#fae8ea", // primary/10, the gift badge
	pageTintRed: "#fbedee",
	pageTintGreen: "#ebf6f0",
	successBg: "#e7f8f2", // emerald-500/10, the one-time password box
	successBorder: "#b7eadb",
	font: "'Raleway', 'Raleway Variable', Arial, Helvetica, sans-serif",
};

/** The sign-in card from the login page, holding the user's email and password. */
export function credentialsEmail(name: string, email: string, password: string, reason: "new" | "reset") {
	const intro =
		reason === "new"
			? "You've been added to the Secret Santa draw. Sign in with the details below to pick your chit."
			: "Your Secret Santa password has been reset. Your old password no longer works.";
	const safeName = escapeHtml(name);
	const safeEmail = escapeHtml(email);
	const safePassword = escapeHtml(password);

	const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>Secret Santa</title>
<link href="https://fonts.googleapis.com/css2?family=Raleway:wght@400;500;600&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background-color:#ffffff;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#ffffff;background-image:radial-gradient(circle at 10% 0%, ${theme.pageTintRed}, transparent 40%),radial-gradient(circle at 90% 100%, ${theme.pageTintGreen}, transparent 40%);">
<tr><td align="center" style="padding:48px 16px;">
	<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:384px;background-color:#ffffff;border:1px solid ${theme.border};border-radius:31px;box-shadow:0 1px 3px rgba(0,0,0,0.1),0 1px 2px -1px rgba(0,0,0,0.1);font-family:${theme.font};color:${theme.foreground};">
	<tr><td style="padding:24px;">
		<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
		<tr><td align="center" style="padding-bottom:8px;">
			<div style="width:56px;height:56px;line-height:56px;border-radius:50%;background-color:${theme.primarySoft};text-align:center;font-size:28px;">&#127873;</div>
		</td></tr>
		<tr><td align="center" style="font-size:24px;line-height:32px;font-weight:600;color:${theme.foreground};">Secret Santa</td></tr>
		<tr><td align="center" style="padding-top:4px;font-size:14px;line-height:20px;color:${theme.mutedForeground};">Hi ${safeName}! ${intro}</td></tr>
		</table>

		<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;">
		<tr><td style="font-size:14px;line-height:20px;font-weight:500;padding-bottom:6px;">Email</td></tr>
		<tr><td style="font-size:14px;line-height:20px;padding:8px 12px;border:1px solid ${theme.border};border-radius:14px;background-color:${theme.muted};">${safeEmail}</td></tr>
		<tr><td style="font-size:14px;line-height:20px;font-weight:500;padding:16px 0 6px;">Password</td></tr>
		<tr><td style="padding:12px;border:1px solid ${theme.successBorder};border-radius:20px;background-color:${theme.successBg};">
			<code style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:16px;line-height:24px;font-weight:600;color:${theme.foreground};">${safePassword}</code>
		</td></tr>
		</table>

		<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;">
		<tr><td align="center" style="border-radius:999px;background-color:${theme.primary};">
			<a href="${loginUrl}" style="display:block;padding:8px 12px;font-size:14px;line-height:20px;font-weight:500;color:#ffffff;text-decoration:none;border-radius:999px;">Sign in</a>
		</td></tr>
		<tr><td align="center" style="padding-top:16px;font-size:12px;line-height:16px;color:${theme.mutedForeground};">You can change this password after signing in.</td></tr>
		</table>
	</td></tr>
	</table>
</td></tr>
</table>
</body>
</html>`;

	const text = `Hi ${name}!\n\n${intro}\n\nEmail: ${email}\nPassword: ${password}\n\nSign in: ${loginUrl}\n\nYou can change this password after signing in.`;
	const subject = reason === "new" ? "Your Secret Santa sign-in details" : "Your new Secret Santa password";
	return { subject, html, text };
}

/** Email a user their sign-in details. Throws if Gmail refuses the message. */
export async function sendCredentials(to: { name: string; email: string }, password: string, reason: "new" | "reset") {
	const { subject, html, text } = credentialsEmail(to.name, to.email, password, reason);
	await transport.sendMail({ from, to: { name: to.name, address: to.email }, subject, html, text });
}
