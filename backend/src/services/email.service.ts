const net = require('net');
const tls = require('tls');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type EmailTemplateParams = {
  title: string;
  message: string;
  actionUrl?: string;
  category?: string;
};

type EmailContent = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

type EmailDelivery = {
  delivered: boolean;
  status: string;
  reason?: string;
};

type SmtpOptions = EmailContent & {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  timeoutMs?: number;
};

type SmtpError = Error & {
  code?: string;
  permanent?: boolean;
  smtpCode?: number;
};

type EmailTransport = (content: EmailContent) => EmailDelivery | Promise<EmailDelivery>;

const isEmailConfigured = () =>
  Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS &&
    process.env.SMTP_FROM
  );

const escapeHtml = (value: string): string =>
  String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const renderEmailTemplate = ({ title, message, actionUrl = '', category = 'notification' }: EmailTemplateParams) => {
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  const appName = process.env.APP_NAME || 'HirePulseAI';
  const safeUrl = actionUrl && /^https?:\/\//i.test(actionUrl) ? actionUrl : '';

  const text = [
    `${appName} — ${title}`,
    '',
    message,
    safeUrl ? `\nOpen: ${safeUrl}` : '',
    '\nYou can manage your notification preferences in your HirePulseAI Profile settings.',
  ]
    .filter(Boolean)
    .join('\n');

  const html = `<!doctype html>
<html>
  <body style="font-family:Arial,sans-serif;background:#faf7f2;color:#2c1f14;padding:24px;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e7dccb;border-radius:12px;padding:24px;">
      <p style="font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#b45309;margin:0 0 8px;">${escapeHtml(appName)} · ${escapeHtml(category)}</p>
      <h2 style="margin:0 0 12px;font-size:20px;color:#2c1f14;">${safeTitle}</h2>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#4b3828;">${safeMessage}</p>
      ${safeUrl ? `<a href="${escapeHtml(safeUrl)}" style="display:inline-block;background:#d97706;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px;font-weight:bold;">View in ${escapeHtml(appName)}</a>` : ''}
      <p style="margin:24px 0 0;font-size:12px;color:#786554;">Manage your notification preferences in Profile settings.</p>
    </div>
  </body>
</html>`;

  return { text, html };
};

/**
 * Minimal SMTP client over Node net/tls supporting AUTH LOGIN / PLAIN and STARTTLS.
 */
const sendViaRawSmtp = ({ host, port, secure, user, pass, from, to, subject, text, html, timeoutMs = 15000 }: SmtpOptions): Promise<EmailDelivery> =>
  new Promise<EmailDelivery>((resolve, reject) => {
    const connectOpts = { host, port };
    let socket = secure ? tls.connect({ ...connectOpts, servername: host }) : net.connect(connectOpts);
    let buffer = '';
    let settled = false;
    let step = 0;

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      reject(err);
    };

    const timer = setTimeout(() => {
      const err: SmtpError = new Error('SMTP connection timed out.');
      err.code = 'ETIMEDOUT';
      fail(err);
    }, timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();

    const finish = (res: EmailDelivery) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.end();
      resolve(res);
    };

    const writeLine = (line: string) => socket.write(`${line}\r\n`);

    const buildMimeMessage = () => {
      const boundary = `hp_${Date.now().toString(16)}`;
      return [
        `From: ${from}`,
        `To: ${to}`,
        `Subject: ${subject}`,
        'MIME-Version: 1.0',
        `Content-Type: multipart/alternative; boundary="${boundary}"`,
        '',
        `--${boundary}`,
        'Content-Type: text/plain; charset="UTF-8"',
        '',
        text,
        `--${boundary}`,
        'Content-Type: text/html; charset="UTF-8"',
        '',
        html,
        `--${boundary}--`,
        '.',
      ].join('\r\n');
    };

    const handleResponse = (code: number, rawLine: string) => {
      if (code >= 500) {
        const err: SmtpError = new Error(`SMTP permanent error (${code}): ${rawLine}`);
        err.permanent = true;
        err.smtpCode = code;
        return fail(err);
      }
      if (code >= 400) {
        const err: SmtpError = new Error(`SMTP transient error (${code}): ${rawLine}`);
        err.permanent = false;
        err.smtpCode = code;
        return fail(err);
      }

      if (step === 0 && code === 220) {
        step = 1;
        writeLine(`EHLO ${host}`);
      } else if (step === 1 && code === 250) {
        if (!secure && /STARTTLS/i.test(rawLine)) {
          step = 10;
          writeLine('STARTTLS');
        } else {
          step = 2;
          writeLine('AUTH LOGIN');
        }
      } else if (step === 10 && code === 220) {
        socket.removeAllListeners('data');
        socket = tls.connect({ socket, servername: host }, () => {
          step = 2;
          socket.on('data', onData);
          writeLine(`EHLO ${host}`);
        });
        step = 1;
      } else if (step === 2 && code === 334) {
        step = 3;
        writeLine(Buffer.from(user, 'utf8').toString('base64'));
      } else if (step === 3 && code === 334) {
        step = 4;
        writeLine(Buffer.from(pass, 'utf8').toString('base64'));
      } else if (step === 4 && code === 235) {
        step = 5;
        writeLine(`MAIL FROM:<${from.replace(/.*<([^>]+)>.*/, '$1')}>`);
      } else if (step === 5 && code === 250) {
        step = 6;
        writeLine(`RCPT TO:<${to}>`);
      } else if (step === 6 && code === 250) {
        step = 7;
        writeLine('DATA');
      } else if (step === 7 && code === 354) {
        step = 8;
        writeLine(buildMimeMessage());
      } else if (step === 8 && code === 250) {
        step = 9;
        writeLine('QUIT');
        finish({ delivered: true, status: 'sent' });
      }
    };

    const onData = (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      const completeLines = lines.filter(Boolean);
      const lastLine = completeLines[completeLines.length - 1];
      if (!lastLine) return;
      const match = lastLine.match(/^(\d{3})\s(.*)$/);
      if (match) {
        handleResponse(Number(match[1]), completeLines.join(' | '));
      }
    };

    socket.on('data', onData);
    socket.on('error', (err: Error) => fail(err));
  });

/**
 * Send an email using configured SMTP or an injected transport (for tests).
 * Never reports delivery as successful when SMTP is not configured.
 */
const sendEmail = async ({ to, subject, text, html }: EmailContent, transport: EmailTransport | null = null): Promise<EmailDelivery> => {
  if (!to || !EMAIL_PATTERN.test(String(to).trim())) {
    const err: SmtpError = new Error('Invalid recipient email address.');
    err.permanent = true;
    throw err;
  }

  if (!transport && !isEmailConfigured()) {
    return {
      delivered: false,
      status: 'skipped',
      reason: 'SMTP transport is not configured.',
    };
  }

  if (typeof transport === 'function') {
    return transport({ to: String(to).trim(), subject, text, html });
  }

  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  return sendViaRawSmtp({
    host: process.env.SMTP_HOST!,
    port,
    secure,
    user: process.env.SMTP_USER!,
    pass: process.env.SMTP_PASS!,
    from: process.env.SMTP_FROM!,
    to: String(to).trim(),
    subject,
    text,
    html,
  });
};

module.exports = {
  isEmailConfigured,
  renderEmailTemplate,
  sendEmail,
  EMAIL_PATTERN,
};
