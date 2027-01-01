import nodemailer from "nodemailer";
import wellKnown from "nodemailer/lib/well-known/index.js";

const messages = {
  CONFIG: "Email unavailable. Configure SMTP_USER and SMTP_PASS.",
  SERVER: "Check SMTP_HOST, SMTP_SERVICE, SMTP_PORT and SMTP_SECURE.",
  FROM: "Configure SMTP_FROM with a single sender address.",
  ADDRESS: "Enter a single valid recipient email address.",
  AUTH: "SMTP authentication failed. Check the account and its app password.",
  NETWORK: "SMTP server unreachable. Check the host, port and network access.",
  TLS: "SMTP encryption failed. Check the port, TLS settings and certificate.",
  DELIVERY: "Email acceptance could not be confirmed. Check the recipient and mail provider.",
};

export class MailError extends Error {
  constructor(code) {
    super(messages[code]);
    this.code = code;
    this.status = code === "ADDRESS" ? 400 : 503;
  }
}

const address = value => typeof value === "string" && /^[^\s@,;<>"\\:]+@[a-z0-9.-]+\.[a-z0-9-]+$/i.test(value);
const header = value => String(value).replace(/[\r\n]+/g, " ").trim();
export const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function settings(env) {
  const user = env.SMTP_USER?.trim();
  let pass = env.SMTP_PASS;
  if (!user || !pass?.trim()) throw new MailError("CONFIG");
  const from = env.SMTP_FROM?.trim() || user;
  if (!address(from)) throw new MailError("FROM");
  const service = !env.SMTP_HOST?.trim() && env.SMTP_SERVICE?.trim();
  const preset = service && wellKnown(service);
  if (service && !preset) throw new MailError("SERVER");
  const host = env.SMTP_HOST?.trim() || preset?.host || "smtp.gmail.com";
  const port = Number(env.SMTP_PORT?.trim() || preset?.port || 465);
  const flag = env.SMTP_SECURE?.trim().toLowerCase();
  const secure = flag ? flag === "true" : port === 465;
  if (!/^[\w.-]+$/.test(host) || !Number.isInteger(port) || port < 1 || port > 65535 ||
      (flag && !["true", "false"].includes(flag)) || (port === 465 && !secure) || (port === 587 && secure)) {
    throw new MailError("SERVER");
  }
  if (/^smtp\.(gmail|googlemail)\.com$/i.test(host)) pass = pass.replace(/\s/g, "");
  return { from, options: {
    host, port, secure, requireTLS: !secure, auth: { user, pass },
    connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 20000,
    disableFileAccess: true, disableUrlAccess: true, debug: false, logger: false,
  } };
}

function safeError(error) {
  if (error instanceof MailError) return error;
  if (error.code === "EAUTH" || error.responseCode === 535) return new MailError("AUTH");
  if (["ETLS", "CERT_HAS_EXPIRED", "ERR_TLS_CERT_ALTNAME_INVALID"].includes(error.code)) return new MailError("TLS");
  if (["EDNS", "ESOCKET", "ETIMEDOUT", "ECONNECTION", "ECONNREFUSED"].includes(error.code)) return new MailError("NETWORK");
  return new MailError("DELIVERY");
}

export function createMailService(env = process.env, create = nodemailer.createTransport) {
  let transport;
  let status = "Unverified";
  async function run(action) {
    try {
      const { from, options } = settings(env);
      transport ??= create(options);
      const result = await action(transport, from);
      status = "Authenticated";
      return result;
    } catch (error) {
      const failure = safeError(error);
      if (!["ADDRESS", "DELIVERY"].includes(failure.code)) status = failure.message;
      throw failure;
    }
  }
  return {
    status: () => status,
    configured() {
      try { settings(env); return true; } catch { return false; }
    },
    verify: () => run(client => client.verify()),
    send: ({ to, subject, html, attachments = [], senderName = "Business OS" }) => run(async (client, from) => {
      if (!address(to)) throw new MailError("ADDRESS");
      const info = await client.sendMail({
        from: { name: header(senderName), address: from }, to: { address: to },
        subject: header(subject), html, attachments,
      });
      if (info.rejected?.length || info.pending?.length ||
          !info.accepted?.some(item => item.toLowerCase() === to.toLowerCase())) {
        throw new MailError("DELIVERY");
      }
      return true;
    }),
  };
}

export const mail = createMailService();
export function mailFailure(res, error) {
  if (error instanceof MailError) return res.status(error.status).json({ success: false, message: error.message });
  return res.status(500).json({ success: false, message: "Could not prepare email. Check the record and try again." });
}
