export interface WhatsAppIntegrationStatus {
  configured: boolean;
  apiVersion: string;
  phoneNumberIdSet: boolean;
  accessTokenSet: boolean;
  businessNumber: string;
  defaultRecipient: string;
  missingVars: string[];
}

export interface WhatsAppMessageResult {
  ok: boolean;
  configured: boolean;
  estado: 'Enviada' | 'Pendiente de configuración' | 'Error';
  destinatario: string;
  detalle: string;
}

export function getWhatsAppConfigStatus(runtimeBusinessNumber?: string, runtimeRecipient?: string): WhatsAppIntegrationStatus {
  const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || 'v21.0';
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() ?? '';
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim() ?? '';
  const businessNumber =
    runtimeBusinessNumber?.trim() ||
    process.env.WHATSAPP_BUSINESS_NUMBER?.trim() ||
    '';
  const defaultRecipient =
    runtimeRecipient?.trim() ||
    process.env.WHATSAPP_DEFAULT_RECIPIENT?.trim() ||
    '';

  const missingVars: string[] = [];
  if (!phoneId) missingVars.push('WHATSAPP_PHONE_NUMBER_ID');
  if (!token) missingVars.push('WHATSAPP_ACCESS_TOKEN');

  return {
    configured: missingVars.length === 0,
    apiVersion,
    phoneNumberIdSet: Boolean(phoneId),
    accessTokenSet: Boolean(token),
    businessNumber,
    defaultRecipient,
    missingVars,
  };
}

/**
 * Prepares and executes an official Meta WhatsApp Cloud API request only when real credentials exist.
 * Never simulates a successful WhatsApp delivery without valid authorization tokens.
 */
export async function sendWhatsAppCloudNotification(params: {
  recipientPhone: string;
  messageText: string;
}): Promise<WhatsAppMessageResult> {
  const status = getWhatsAppConfigStatus();
  const cleanRecipient = params.recipientPhone.replace(/[^\d+]/g, '');

  if (!status.configured) {
    return {
      ok: false,
      configured: false,
      estado: 'Pendiente de configuración',
      destinatario: params.recipientPhone,
      detalle: `Integración preparada para Meta WhatsApp Cloud API (${status.apiVersion}). Faltan credenciales en .env: ${status.missingVars.join(', ')}.`,
    };
  }

  if (!cleanRecipient) {
    return {
      ok: false,
      configured: true,
      estado: 'Error',
      destinatario: params.recipientPhone,
      detalle: 'Número de destinatario inválido para WhatsApp Business.',
    };
  }

  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID!.trim();
  const token = process.env.WHATSAPP_ACCESS_TOKEN!.trim();
  const endpoint = `https://graph.facebook.com/${status.apiVersion}/${phoneId}/messages`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: cleanRecipient.replace(/^\+/, ''),
        type: 'text',
        text: {
          preview_url: false,
          body: params.messageText,
        },
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      return {
        ok: false,
        configured: true,
        estado: 'Error',
        destinatario: params.recipientPhone,
        detalle: `Meta Cloud API respondió HTTP ${response.status}: ${errorBody.slice(0, 180)}`,
      };
    }

    return {
      ok: true,
      configured: true,
      estado: 'Enviada',
      destinatario: params.recipientPhone,
      detalle: 'Mensaje aceptado por WhatsApp Cloud API oficial.',
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      estado: 'Error',
      destinatario: params.recipientPhone,
      detalle: err instanceof Error ? err.message : 'Error de red al conectar con Graph API',
    };
  }
}
