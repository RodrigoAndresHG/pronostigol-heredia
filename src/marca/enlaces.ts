/**
 * Enlaces externos de la marca HeredIA + helpers de seguimiento.
 *
 * TODO lo de captación de tráfico (WhatsApp, LMS) sale de aquí. Si cambias
 * una URL, la cambias una sola vez en este archivo.
 */

/** Dominio del LMS / plataforma de la metodología HeredIA. */
export const LMS_URL = 'https://builder.rodriheredia.com';

/**
 * Canal de WhatsApp (broadcast) donde publicas predicciones. Destino final;
 * los CTAs NO enlazan aquí directo sino vía el redirect del LMS (abajo).
 */
export const WHATSAPP_CANAL =
  'https://whatsapp.com/channel/0029VbD3AGkLikg5aJbgRq0l';

/**
 * Redirect interno del LMS que REGISTRA el click a WhatsApp (tabla
 * link_click_events, por `src`) y luego reenvía al canal. WhatsApp no acepta
 * UTMs, así que este redirect es la forma de atribuir el click server-side.
 */
export const LMS_WHATSAPP_REDIRECT = `${LMS_URL}/go/whatsapp`;

/**
 * Registro del CURSO GRATIS (captura de email). El tráfico del Mundial aterriza
 * AQUÍ, no en la home genérica del LMS. `intent=explore` = camino gratuito.
 */
export const LMS_REGISTRO_URL = `${LMS_URL}/registro`;

/**
 * URL del registro del curso gratis con UTMs, para atribuir el tráfico de
 * PronostiGol en el LMS. `contenido` identifica el punto exacto del que vino el
 * clic (ej. 'inicio', 'historial', 'modal'). El LMS lo guarda en /registro.
 */
export function lmsConSeguimiento(contenido: string): string {
  return conUtm(LMS_REGISTRO_URL, contenido, { intent: 'explore' });
}

/**
 * CTA al Canal de WhatsApp: pasa por el redirect del LMS (/go/whatsapp?src=…)
 * para que el click quede REGISTRADO en tu BD (link_click_events) y luego
 * reenvíe al canal. El punto exacto del click (barra, modal, banda…) se mide
 * aparte con el evento de analítica del cliente.
 */
export function canalConSeguimiento(): string {
  const u = new URL(LMS_WHATSAPP_REDIRECT);
  u.searchParams.set('src', 'pronostigol');
  return u.toString();
}

/** Añade los UTMs estándar de la campaña (y params extra) a una URL. */
function conUtm(
  base: string,
  contenido: string,
  extra?: Record<string, string>
): string {
  try {
    const u = new URL(base);
    // Params propios (p. ej. intent) antes que los UTMs, para que la URL quede
    // como .../registro?intent=explore&utm_source=pronostigol&...
    for (const [k, v] of Object.entries(extra ?? {})) u.searchParams.set(k, v);
    u.searchParams.set('utm_source', 'pronostigol');
    u.searchParams.set('utm_medium', 'app');
    u.searchParams.set('utm_campaign', 'mundial2026');
    u.searchParams.set('utm_content', contenido);
    return u.toString();
  } catch {
    return base;
  }
}
