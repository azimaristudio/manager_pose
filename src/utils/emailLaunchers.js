import { stripEmojis } from './fichaValidation';

function sanitizeEmailField(value) {
  return stripEmojis(String(value ?? '')).trim();
}

/**
 * Builds a Gmail web compose URL without requiring OAuth or SMTP.
 */
export function buildGmailComposeUrl({ to = '', subject = '', body = '' } = {}) {
  const cleanTo = sanitizeEmailField(to);
  const cleanSubject = sanitizeEmailField(subject);
  const cleanBody = sanitizeEmailField(body);

  const params = new URLSearchParams();
  params.set('view', 'cm');
  params.set('fs', '1');
  if (cleanTo) params.set('to', cleanTo);
  if (cleanSubject) params.set('su', cleanSubject);
  if (cleanBody) params.set('body', cleanBody);

  return `https://mail.google.com/mail/?${params.toString()}`;
}

/**
 * Builds a standard mailto: URI for the user's default mail client.
 */
export function buildMailtoUrl({ to = '', subject = '', body = '' } = {}) {
  const cleanTo = sanitizeEmailField(to);
  const cleanSubject = sanitizeEmailField(subject);
  const cleanBody = sanitizeEmailField(body);

  const encodedTo = cleanTo
    .split(',')
    .map((addr) => encodeURIComponent(addr.trim()))
    .filter(Boolean)
    .join(',');

  const queryParts = [];
  if (cleanSubject) {
    queryParts.push(`subject=${encodeURIComponent(cleanSubject)}`);
  }
  if (cleanBody) {
    queryParts.push(`body=${encodeURIComponent(cleanBody)}`);
  }

  const queryString = queryParts.length > 0 ? `?${queryParts.join('&')}` : '';
  return `mailto:${encodedTo}${queryString}`;
}

/**
 * Builds the Reply-To or No-Reply footer block for outgoing messages.
 */
export function buildReplyNoticeBlock({
  expectsReply = true,
  replyToEmail = '',
} = {}) {
  const cleanReplyTo = sanitizeEmailField(replyToEmail);
  if (expectsReply) {
    return cleanReplyTo
      ? `Para confirmar disponibilidade ou responder esta seleção, responda diretamente para ${cleanReplyTo}.`
      : 'Para confirmar disponibilidade ou responder esta seleção, responda diretamente a este e-mail.';
  }
  return 'Comunicado informativo da agência — não é necessário responder esta mensagem.';
}

/**
 * Non-destructively replaces any previously generated reply/no-reply footer
 * in the message body with the current setting.
 */
export function applyReplyNoticeToBody(
  currentBody = '',
  { expectsReply = true, replyToEmail = '' } = {}
) {
  const raw = stripEmojis(String(currentBody ?? ''));
  const stripped = raw
    .replace(
      /(\r?\n)*Para confirmar disponibilidade ou responder esta seleção, responda diretamente (?:para [^\r\n]+|a este e-mail)\./g,
      ''
    )
    .replace(
      /(\r?\n)*Comunicado informativo da agência — não é necessário responder esta mensagem\./g,
      ''
    );

  const base = stripped.replace(/\s+$/, '');
  const notice = buildReplyNoticeBlock({ expectsReply, replyToEmail });
  return base ? `${base}\n\n${notice}` : notice;
}

/**
 * Formats a clean PT-BR plain-text message block for clipboard fallback.
 */
export function formatCopyableEmailMessage({
  to = '',
  subject = '',
  body = '',
  replyTo = '',
  expectsReply = true,
} = {}) {
  const cleanTo = sanitizeEmailField(to);
  const cleanReplyTo = sanitizeEmailField(replyTo);
  const cleanSubject = sanitizeEmailField(subject);
  const cleanBody = sanitizeEmailField(body);

  const lines = [];
  if (cleanTo) lines.push(`Para: ${cleanTo}`);
  if (expectsReply === false) {
    lines.push('Retorno: Sem resposta (No-Reply)');
  } else if (cleanReplyTo) {
    lines.push(`Reply-To: ${cleanReplyTo}`);
  }
  if (cleanSubject) lines.push(`Assunto: ${cleanSubject}`);
  if (cleanBody) {
    if (lines.length > 0) lines.push('');
    lines.push(cleanBody);
  }

  return lines.join('\n').trim();
}
