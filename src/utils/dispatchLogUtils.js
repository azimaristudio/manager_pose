import {
  buildPackagePublicUrl,
  formatPackageTypesLabel,
  resolvePackageDispatchStatus,
} from '../services/packagesService';
import {
  buildInviteUrl,
  getInviteQuota,
  resolveInviteEffectiveStatus,
} from '../services/talentInvitesService';
import { extractContactEmail } from './contactActions';
import { toBrazilianTitleCase } from './textFormatters';

export const DISPATCH_STATUS_META = {
  link_gerado: {
    label: 'Link gerado',
    badgeClass: 'bg-amber-500/10 text-[#F59E0B] border border-amber-500/30',
    dotClass: 'bg-[#F59E0B]',
  },
  enviado: {
    label: 'Enviado',
    badgeClass: 'bg-emerald-500/10 text-[#10B981] border border-emerald-500/30',
    dotClass: 'bg-[#10B981]',
  },
  entregue: {
    label: 'Entregue',
    badgeClass: 'bg-emerald-500/10 text-[#10B981] border border-emerald-500/35',
    dotClass: 'bg-[#10B981]',
  },
  aberto: {
    label: 'Aberto',
    badgeClass: 'bg-sky-500/10 text-sky-400 border border-sky-500/30',
    dotClass: 'bg-[#38BDF8]',
  },
  utilizado: {
    label: 'Utilizado',
    badgeClass: 'bg-emerald-500/10 text-[#10B981] border border-emerald-500/30',
    dotClass: 'bg-[#10B981]',
  },
  encerrado: {
    label: 'Encerrado',
    badgeClass: 'bg-zinc-500/15 text-[#A1A1AA] border border-zinc-500/30',
    dotClass: 'bg-[#A1A1AA]',
  },
  expirado: {
    label: 'Expirado',
    badgeClass: 'bg-zinc-500/15 text-[#A1A1AA] border border-zinc-500/30',
    dotClass: 'bg-[#A1A1AA]',
  },
  devolvido: {
    label: 'Devolvido',
    badgeClass: 'bg-red-500/10 text-[#EF4444] border border-red-500/35',
    dotClass: 'bg-[#EF4444]',
  },
};

export const TERMINAL_DISPATCH_STATUSES = new Set([
  'utilizado',
  'encerrado',
  'expirado',
]);

export function resolveInviteDispatchState(invite, nowMs = Date.now()) {
  if (!invite) {
    return {
      status: 'encerrado',
      awaitingReturn: false,
      isTerminal: true,
      effectiveStatus: 'expired',
    };
  }

  const effectiveStatus = resolveInviteEffectiveStatus(invite, nowMs);
  const rawStatus = String(invite.status || '').trim().toLowerCase();

  if (
    effectiveStatus === 'used' ||
    rawStatus === 'used' ||
    rawStatus === 'utilized' ||
    rawStatus === 'consumed' ||
    rawStatus === 'submitted' ||
    rawStatus === 'completed' ||
    rawStatus === 'utilizado' ||
    rawStatus === 'concluido'
  ) {
    return {
      status: 'utilizado',
      awaitingReturn: false,
      isTerminal: true,
      effectiveStatus: 'used',
    };
  }

  if (
    effectiveStatus === 'revoked' ||
    rawStatus === 'revoked' ||
    rawStatus === 'closed' ||
    rawStatus === 'cancelled' ||
    rawStatus === 'canceled' ||
    rawStatus === 'encerrado' ||
    rawStatus === 'cancelado'
  ) {
    return {
      status: 'encerrado',
      awaitingReturn: false,
      isTerminal: true,
      effectiveStatus: 'revoked',
    };
  }

  if (
    effectiveStatus === 'expired' ||
    rawStatus === 'expired' ||
    rawStatus === 'expirado'
  ) {
    return {
      status: 'expirado',
      awaitingReturn: false,
      isTerminal: true,
      effectiveStatus: 'expired',
    };
  }

  if (effectiveStatus === 'active') {
    return {
      status: 'aberto',
      awaitingReturn: true,
      isTerminal: false,
      effectiveStatus: 'active',
    };
  }

  return {
    status: 'enviado',
    awaitingReturn: true,
    isTerminal: false,
    effectiveStatus: 'pending',
  };
}

export function toMillisSafe(tsOrDate) {
  if (!tsOrDate) return 0;
  if (typeof tsOrDate.toMillis === 'function') {
    const ms = tsOrDate.toMillis();
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof tsOrDate.toDate === 'function') {
    const d = tsOrDate.toDate();
    return d && !Number.isNaN(d.getTime()) ? d.getTime() : 0;
  }
  if (typeof tsOrDate === 'object' && typeof tsOrDate.seconds === 'number') {
    const ms = tsOrDate.seconds * 1000;
    return Number.isFinite(ms) ? ms : 0;
  }
  const parsed = new Date(tsOrDate).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatDispatchDateTimePtBr(tsOrDateOrMs) {
  const ms =
    typeof tsOrDateOrMs === 'number' ? tsOrDateOrMs : toMillisSafe(tsOrDateOrMs);
  if (!ms) return '—';
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '—';
  const datePart = d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} • ${timePart}`;
}

function buildTalentsIndex(talents = []) {
  const map = new Map();
  if (!Array.isArray(talents)) return map;
  talents.forEach((t) => {
    if (t?.id) map.set(String(t.id), t);
  });
  return map;
}

/**
 * Aggregates real Firestore records (packages, talent_invites, talent_updates,
 * and logged manual dispatches) into a unified, null-safe dispatch timeline.
 */
export function buildUnifiedDispatchList({
  packages = [],
  invites = [],
  pendingUpdates = [],
  activityLogs = [],
  talents = [],
  currentUserEmail = '',
} = {}) {
  const items = [];
  const talentsById = buildTalentsIndex(talents);
  const safePackages = Array.isArray(packages) ? packages : [];
  const safeInvites = Array.isArray(invites) ? invites : [];
  const safeUpdates = Array.isArray(pendingUpdates) ? pendingUpdates : [];
  const safeLogs = Array.isArray(activityLogs) ? activityLogs : [];
  const invitesByToken = new Map();
  safeInvites.forEach((inv) => {
    const token = String(inv?.id || inv?.token || '').trim();
    if (token) invitesByToken.set(token, inv);
  });

  safePackages.forEach((pkg) => {
    if (!pkg || pkg.isDeleted === true) return;
    const token = String(pkg.token || pkg.id || '').trim();
    if (!token) return;

    const typesLabel = formatPackageTypesLabel(pkg);
    const talentSnapshots = Array.isArray(pkg.talents) ? pkg.talents : [];
    const talentNames = talentSnapshots
      .map((t) => toBrazilianTitleCase(t?.nomeArtistico || ''))
      .filter(Boolean);
    const dispatchStatus = resolvePackageDispatchStatus(pkg);
    const sentChannel = String(pkg.sentChannel || '').trim();
    const channelLabel =
      dispatchStatus === 'link_gerado'
        ? 'Pacote de Casting'
        : sentChannel || 'Pacote de Casting';

    const selectedIds = Array.isArray(pkg.clientSelection?.selectedTalentIds)
      ? pkg.clientSelection.selectedTalentIds
      : [];

    const packageUrl = buildPackagePublicUrl(token);
    const previewParts = [
      `Pacote ${typesLabel} com ${talentSnapshots.length} ${
        talentSnapshots.length === 1 ? 'talento' : 'talentos'
      }.`,
    ];
    if (pkg.status === 'client_responded') {
      previewParts.push(
        `Cliente respondeu com ${selectedIds.length} ${
          selectedIds.length === 1 ? 'talento selecionado' : 'talentos selecionados'
        }.`
      );
    } else if (pkg.status === 'reviewed') {
      previewParts.push('Seleção revisada pelo booker.');
    } else if (dispatchStatus === 'link_gerado') {
      previewParts.push('Link exclusivo gerado — ainda não enviado ao cliente.');
    } else {
      previewParts.push('Enviado ao cliente — aguardando abertura e seleção.');
    }
    previewParts.push(`Link: ${packageUrl}`);

    items.push({
      id: `pkg_${token}`,
      sourceType: 'package',
      category: 'pacotes',
      channel: channelLabel,
      recipientName: toBrazilianTitleCase(pkg.clientName || 'Cliente'),
      recipientEmail: String(
        pkg.clientEmail || pkg.clientSelection?.clientEmail || ''
      ).trim(),
      subject: `${pkg.title || 'Pacote de Casting'} (${typesLabel})`,
      replyTo: String(pkg.createdByEmail || currentUserEmail || '').trim(),
      expectsReply: true,
      sentBy: String(pkg.sentBy || pkg.createdBy || 'Booker').trim(),
      status: dispatchStatus,
      awaitingReturn:
        dispatchStatus === 'enviado' &&
        pkg.status === 'awaiting_client' &&
        pkg.isClosed !== true,
      timestampMs: toMillisSafe(pkg.sentAt || pkg.createdAt || pkg.updatedAt),
      sentAtMs: toMillisSafe(pkg.sentAt),
      sentChannel,
      packageToken: token,
      packageUrl,
      talentId: null,
      talentNames,
      previewSummary: previewParts.join('\n'),
    });
  });

  safeInvites.forEach((inv) => {
    if (!inv) return;
    const token = String(inv.id || inv.token || '').trim();
    if (!token) return;

    const { maxUses, usesCount, isBatch } = getInviteQuota(inv);
    const inviteState = resolveInviteDispatchState(inv);
    const { effectiveStatus } = inviteState;
    const inviteUrl = buildInviteUrl(token);
    const recipientRaw =
      inv.recipientName || inv.batchLabel || 'Talento Convidado';

    const previewLines = [
      isBatch
        ? `Convite em lote (${usesCount}/${maxUses} preenchimentos utilizados).`
        : `Convite único (${usesCount}/${maxUses} utilizado).`,
      `Status atual: ${
        effectiveStatus === 'used'
          ? 'Utilizado'
          : effectiveStatus === 'active'
          ? 'Em andamento'
          : effectiveStatus === 'expired'
          ? 'Expirado'
          : effectiveStatus === 'revoked'
          ? 'Cancelado'
          : 'Aguardando envio'
      }.`,
      `Link: ${inviteUrl}`,
    ];

    items.push({
      id: `inv_${token}`,
      sourceType: 'invite',
      isBatch: Boolean(isBatch),
      category: 'avisos',
      channel: isBatch ? 'Convite em Lote' : 'Convite Ficha Online',
      recipientName: toBrazilianTitleCase(recipientRaw),
      recipientEmail: String(inv.expectedEmail || '').trim(),
      subject: inv.batchLabel
        ? `Convite Ficha Online — ${inv.batchLabel}`
        : 'Convite para Ficha Online',
      replyTo: String(inv.createdByEmail || currentUserEmail || '').trim(),
      expectsReply: true,
      sentBy: String(inv.createdBy || 'Booker').trim(),
      status: inviteState.status,
      awaitingReturn: inviteState.awaitingReturn,
      timestampMs: toMillisSafe(inv.createdAt || inv.lastUsedAt || inv.usedAt),
      packageToken: null,
      inviteUrl,
      talentId: inv.usedByTalentId ? String(inv.usedByTalentId) : null,
      talentNames: inv.submittedName
        ? [toBrazilianTitleCase(inv.submittedName)]
        : [],
      previewSummary: previewLines.join('\n'),
    });
  });

  safeUpdates.forEach((upd) => {
    if (!upd?.id) return;
    const matchedTalent = upd.talentId
      ? talentsById.get(String(upd.talentId))
      : null;
    const resolvedEmail = matchedTalent
      ? extractContactEmail(matchedTalent)
      : '';

    const slotsCount =
      upd.polaSlots && typeof upd.polaSlots === 'object'
        ? Object.values(upd.polaSlots).filter(
            (u) => typeof u === 'string' && u.trim()
          ).length
        : 0;
    const arrayCount = Array.isArray(upd.polas) ? upd.polas.length : 0;
    const photosCount = Math.max(slotsCount, arrayCount);
    const measCount =
      upd.measurements && typeof upd.measurements === 'object'
        ? Object.values(upd.measurements).filter(
            (v) => v !== null && v !== undefined && String(v).trim() !== ''
          ).length
        : 0;

    const countParts = [];
    if (photosCount > 0) {
      countParts.push(`${photosCount} ${photosCount === 1 ? 'foto' : 'fotos'}`);
    }
    if (measCount > 0) {
      countParts.push(`${measCount} ${measCount === 1 ? 'medida' : 'medidas'}`);
    }

    const talentDisplay = toBrazilianTitleCase(upd.talentName || 'Talento');

    items.push({
      id: `upd_${upd.id}`,
      sourceType: 'pola_update',
      category: 'polas',
      channel: 'Polas / Medidas',
      recipientName: talentDisplay,
      recipientEmail: String(resolvedEmail || '').trim(),
      subject:
        countParts.length > 0
          ? `Atualização de Polas e Medidas (${countParts.join(' • ')})`
          : 'Atualização de Polas e Medidas',
      replyTo: String(currentUserEmail || '').trim(),
      expectsReply: true,
      sentBy: 'Talento (Link Público)',
      status: upd.status === 'approved' ? 'entregue' : 'aberto',
      awaitingReturn: upd.status === 'pending',
      timestampMs: toMillisSafe(upd.createdAt || upd.createdAtIso),
      packageToken: null,
      talentId: upd.talentId ? String(upd.talentId) : null,
      talentNames: [talentDisplay],
      previewSummary:
        upd.status === 'pending'
          ? `Submissão recebida via link público aguardando revisão do booker.${
              countParts.length > 0 ? ` Itens: ${countParts.join(', ')}.` : ''
            }`
          : 'Atualização de Polas e Medidas revisada.',
    });
  });

  safeLogs.forEach((log) => {
    if (!log || log.action !== 'dispatch_logged') return;
    const meta =
      log.dispatchMeta && typeof log.dispatchMeta === 'object'
        ? log.dispatchMeta
        : {};
    let statusKey = DISPATCH_STATUS_META[meta.status]
      ? meta.status
      : 'enviado';
    const linkedInviteToken = String(
      meta.inviteToken || log.inviteToken || ''
    ).trim();
    const linkedInvite = linkedInviteToken
      ? invitesByToken.get(linkedInviteToken)
      : null;
    const linkedInviteState = linkedInvite
      ? resolveInviteDispatchState(linkedInvite)
      : null;
    if (linkedInviteState?.isTerminal) {
      statusKey = linkedInviteState.status;
    }

    const recipientName = toBrazilianTitleCase(
      meta.recipientName || log.talentName || 'Destinatário'
    );
    const matchedTalent =
      meta.talentId || log.talentId
        ? talentsById.get(String(meta.talentId || log.talentId))
        : null;
    const recipientEmail = String(
      meta.recipientEmail ||
        (matchedTalent ? extractContactEmail(matchedTalent) : '') ||
        ''
    ).trim();

    const expectsReply = meta.expectsReply !== false;
    const isTerminalStatus = TERMINAL_DISPATCH_STATUSES.has(statusKey);

    items.push({
      id: `log_${log.id}`,
      sourceType: 'manual_dispatch',
      category: meta.category || 'avisos',
      channel: meta.channel || 'E-mail externo',
      recipientName,
      recipientEmail,
      subject: meta.subject || log.details || 'Comunicação direta',
      replyTo: expectsReply
        ? String(meta.replyTo || currentUserEmail || '').trim()
        : '',
      expectsReply,
      sentBy: String(log.actorName || 'Booker').trim(),
      status: statusKey,
      awaitingReturn:
        expectsReply &&
        !isTerminalStatus &&
        statusKey !== 'devolvido' &&
        statusKey !== 'entregue' &&
        statusKey !== 'aberto',
      timestampMs: toMillisSafe(log.createdAt || log.createdAtIso),
      packageToken: meta.packageToken || log.packageToken || null,
      packageUrl: meta.packageToken
        ? buildPackagePublicUrl(meta.packageToken)
        : null,
      talentId: meta.talentId || log.talentId || null,
      talentNames: recipientName ? [recipientName] : [],
      previewSummary: String(meta.bodyPreview || log.details || '').trim(),
    });
  });

  return items.sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
}

/**
 * Computes canonical dispatch summary counters shared by Envios and Dashboard.
 */
export function computeDispatchSummaryMetrics(dispatches = []) {
  const safeList = Array.isArray(dispatches) ? dispatches : [];
  let enviados = 0;
  let aguardandoRetorno = 0;
  let linksGerados = 0;
  let devolvidos = 0;
  let abertos = 0;

  safeList.forEach((d) => {
    if (!d) return;
    if (d.status === 'link_gerado') {
      linksGerados += 1;
    } else {
      enviados += 1;
    }
    if (d.status === 'aberto') {
      abertos += 1;
    }
    if (d.status === 'devolvido') {
      devolvidos += 1;
    }
    if (Boolean(d.awaitingReturn) && !TERMINAL_DISPATCH_STATUSES.has(d.status)) {
      aguardandoRetorno += 1;
    }
  });

  return {
    enviados,
    aguardandoRetorno,
    linksGerados,
    devolvidos,
    abertos,
  };
}
