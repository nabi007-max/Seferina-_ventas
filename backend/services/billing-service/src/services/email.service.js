const net = require('net');
const tls = require('tls');

const boolEnv = (value, fallback = false) => {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'si', 'on'].includes(String(value).toLowerCase());
};

const getSmtpConfig = () => {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = boolEnv(process.env.SMTP_SECURE, port === 465);

  return {
    host,
    port,
    secure,
    starttls: boolEnv(process.env.SMTP_STARTTLS, !secure),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    fromName: process.env.SMTP_FROM_NAME || 'Serafina',
    rejectUnauthorized: boolEnv(process.env.SMTP_REJECT_UNAUTHORIZED, true)
  };
};

const isEmailConfigured = () => {
  const config = getSmtpConfig();
  return Boolean(config.host && config.port && config.from);
};

const encodeHeader = (value) => {
  const text = String(value || '');
  if (/^[\x00-\x7F]*$/.test(text)) return text;
  return `=?UTF-8?B?${Buffer.from(text, 'utf8').toString('base64')}?=`;
};

const sanitizeAddress = (value) => String(value || '').replace(/[\r\n<>]/g, '').trim();

const formatAddress = (email, name) => {
  const safeEmail = sanitizeAddress(email);
  const safeName = String(name || '').replace(/[\r\n"]/g, '').trim();
  return safeName ? `"${encodeHeader(safeName)}" <${safeEmail}>` : safeEmail;
};

const wrapBase64 = (value) => String(value || '').replace(/\s+/g, '').match(/.{1,76}/g)?.join('\r\n') || '';

const escapeLeadingDot = (value) => String(value).replace(/^\./gm, '..');

const buildMimeMessage = ({ from, fromName, to, subject, text, html, attachments = [] }) => {
  const boundary = `----serafina-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const parts = [
    `From: ${formatAddress(from, fromName)}`,
    `To: ${formatAddress(to)}`,
    `Subject: ${encodeHeader(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    text || '',
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    html || '',
    ''
  ];

  attachments.forEach((attachment) => {
    const fileName = String(attachment.filename || 'factura.pdf').replace(/["\r\n]/g, '');
    parts.push(
      `--${boundary}`,
      `Content-Type: ${attachment.contentType || 'application/octet-stream'}; name="${fileName}"`,
      'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${fileName}"`,
      '',
      wrapBase64(attachment.contentBase64),
      ''
    );
  });

  parts.push(`--${boundary}--`, '');
  return escapeLeadingDot(parts.join('\r\n'));
};

const readResponse = (socket) => new Promise((resolve, reject) => {
  let buffer = '';
  const cleanup = () => {
    socket.off('data', onData);
    socket.off('error', onError);
  };
  const onError = (error) => {
    cleanup();
    reject(error);
  };
  const onData = (chunk) => {
    buffer += chunk.toString('utf8');
    const lines = buffer.split(/\r?\n/).filter(Boolean);
    const last = lines[lines.length - 1];
    if (last && /^\d{3}\s/.test(last)) {
      cleanup();
      resolve({ code: Number(last.slice(0, 3)), message: buffer.trim() });
    }
  };
  socket.on('data', onData);
  socket.on('error', onError);
});

const commandLabel = (command, label) => {
  if (label) return label;
  const firstToken = String(command || '').split(' ')[0];
  return /^[A-Z]+$/i.test(firstToken) ? firstToken.toUpperCase() : 'AUTH';
};

const writeCommand = async (socket, command, acceptedCodes, label = '') => {
  socket.write(`${command}\r\n`);
  const response = await readResponse(socket);
  if (!acceptedCodes.includes(response.code)) {
    throw new Error(`SMTP rechazó "${commandLabel(command, label)}": ${response.message}`);
  }
  return response;
};

const connectSmtp = (config) => new Promise((resolve, reject) => {
  const options = {
    host: config.host,
    port: config.port,
    servername: config.host,
    rejectUnauthorized: config.rejectUnauthorized
  };
  const socket = config.secure ? tls.connect(options) : net.connect(options);
  socket.setTimeout(20000);
  socket.once(config.secure ? 'secureConnect' : 'connect', () => resolve(socket));
  socket.once('error', reject);
  socket.once('timeout', () => {
    socket.destroy();
    reject(new Error('Tiempo de espera agotado al conectar con SMTP'));
  });
});

const upgradeToTls = (socket, config) => new Promise((resolve, reject) => {
  const secureSocket = tls.connect({
    socket,
    servername: config.host,
    rejectUnauthorized: config.rejectUnauthorized
  });
  secureSocket.once('secureConnect', () => resolve(secureSocket));
  secureSocket.once('error', reject);
});

const sendMail = async ({ to, subject, text, html, attachments }) => {
  const config = getSmtpConfig();
  if (!isEmailConfigured()) {
    throw new Error('SMTP no configurado. Defina SMTP_HOST, SMTP_PORT, SMTP_FROM y credenciales si corresponde.');
  }

  let socket = await connectSmtp(config);
  try {
    await readResponse(socket);
    await writeCommand(socket, 'EHLO serafina.local', [250]);

    if (!config.secure && config.starttls) {
      await writeCommand(socket, 'STARTTLS', [220]);
      socket = await upgradeToTls(socket, config);
      await writeCommand(socket, 'EHLO serafina.local', [250]);
    }

    if (config.user && config.pass) {
      const plainAuth = Buffer.from(`\u0000${config.user}\u0000${config.pass}`).toString('base64');
      try {
        await writeCommand(socket, `AUTH PLAIN ${plainAuth}`, [235]);
      } catch (plainError) {
        await writeCommand(socket, 'AUTH LOGIN', [334]);
        await writeCommand(socket, Buffer.from(config.user).toString('base64'), [334], 'AUTH LOGIN USER');
        await writeCommand(socket, Buffer.from(config.pass).toString('base64'), [235], 'AUTH LOGIN PASSWORD');
      }
    }

    await writeCommand(socket, `MAIL FROM:<${sanitizeAddress(config.from)}>`, [250]);
    await writeCommand(socket, `RCPT TO:<${sanitizeAddress(to)}>`, [250, 251]);
    await writeCommand(socket, 'DATA', [354]);

    const message = buildMimeMessage({
      from: config.from,
      fromName: config.fromName,
      to,
      subject,
      text,
      html,
      attachments
    });
    socket.write(`${message}\r\n.\r\n`);
    const dataResponse = await readResponse(socket);
    if (dataResponse.code !== 250) {
      throw new Error(`SMTP no aceptó el mensaje: ${dataResponse.message}`);
    }

    await writeCommand(socket, 'QUIT', [221, 250]);
  } finally {
    socket.end();
  }
};

module.exports = {
  isEmailConfigured,
  sendMail
};
