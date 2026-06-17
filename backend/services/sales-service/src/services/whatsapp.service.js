const https = require('https');

const boolEnv = (value, fallback = false) => {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'si', 'on'].includes(String(value).toLowerCase());
};

const getWhatsAppConfig = () => ({
  accessToken: process.env.WHATSAPP_ACCESS_TOKEN,
  phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
  apiVersion: process.env.WHATSAPP_API_VERSION || 'v23.0',
  previewUrl: boolEnv(process.env.WHATSAPP_PREVIEW_URL, false),
  messageType: String(process.env.WHATSAPP_MESSAGE_TYPE || 'text').toLowerCase(),
  templateName: process.env.WHATSAPP_TEMPLATE_NAME,
  templateLanguage: process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'es',
  templateUseMessageParameter: boolEnv(process.env.WHATSAPP_TEMPLATE_USE_MESSAGE_PARAMETER, true)
});

const isWhatsAppConfigured = () => {
  const config = getWhatsAppConfig();
  return Boolean(config.accessToken && config.phoneNumberId);
};

const parseJson = (value) => {
  try {
    return JSON.parse(value);
  } catch (error) {
    return null;
  }
};

const requestGraphApi = (path, body) => new Promise((resolve, reject) => {
  const config = getWhatsAppConfig();
  const payload = JSON.stringify(body);

  const req = https.request({
    protocol: 'https:',
    hostname: 'graph.facebook.com',
    path: `/${config.apiVersion}${path}`,
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload)
    },
    timeout: 20000
  }, (res) => {
    let responseBody = '';
    res.on('data', chunk => {
      responseBody += chunk.toString('utf8');
    });
    res.on('end', () => {
      const data = parseJson(responseBody) || { raw: responseBody };
      if (res.statusCode >= 200 && res.statusCode < 300) {
        resolve(data);
        return;
      }

      const apiMessage = data?.error?.message || data?.error || responseBody || `HTTP ${res.statusCode}`;
      const error = new Error(`WhatsApp API rechazó el mensaje: ${apiMessage}`);
      error.statusCode = res.statusCode;
      error.response = data;
      reject(error);
    });
  });

  req.on('timeout', () => {
    req.destroy(new Error('Tiempo de espera agotado al conectar con WhatsApp API'));
  });
  req.on('error', reject);
  req.write(payload);
  req.end();
});

const sendTextMessage = async ({ to, text }) => {
  const config = getWhatsAppConfig();
  if (!isWhatsAppConfigured()) {
    throw new Error('WhatsApp no configurado. Defina WHATSAPP_ACCESS_TOKEN y WHATSAPP_PHONE_NUMBER_ID en sales-service/.env.');
  }

  return requestGraphApi(`/${config.phoneNumberId}/messages`, {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'text',
    text: {
      preview_url: config.previewUrl,
      body: text
    }
  });
};

const sendTemplateMessage = async ({ to, text }) => {
  const config = getWhatsAppConfig();
  if (!isWhatsAppConfigured()) {
    throw new Error('WhatsApp no configurado. Defina WHATSAPP_ACCESS_TOKEN y WHATSAPP_PHONE_NUMBER_ID en sales-service/.env.');
  }

  if (!config.templateName) {
    throw new Error('Plantilla de WhatsApp no configurada. Defina WHATSAPP_TEMPLATE_NAME en sales-service/.env.');
  }

  const template = {
    name: config.templateName,
    language: {
      code: config.templateLanguage
    }
  };

  if (config.templateUseMessageParameter) {
    template.components = [{
      type: 'body',
      parameters: [{
        type: 'text',
        text
      }]
    }];
  }

  return requestGraphApi(`/${config.phoneNumberId}/messages`, {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'template',
    template
  });
};

const sendMessage = async ({ to, text }) => {
  const config = getWhatsAppConfig();
  if (config.messageType === 'template') {
    return sendTemplateMessage({ to, text });
  }
  return sendTextMessage({ to, text });
};

module.exports = {
  isWhatsAppConfigured,
  sendTextMessage,
  sendTemplateMessage,
  sendMessage
};
