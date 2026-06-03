export const CONTACT = {
  whatsapp: {
    display: '+593 98 597 2177',
    local:   '0985972177',
    digits:  '593985972177',
  },
} as const;

export function buildWhatsAppUrl(message?: string): string {
  const base = `https://wa.me/${CONTACT.whatsapp.digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
