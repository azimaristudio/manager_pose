import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { stripEmojis } from '../utils/fichaValidation';
import { toBrazilianTitleCase } from '../utils/textFormatters';

export const PROJECTS_COLLECTION = 'projects';

export const PROJECT_STATUS_META = {
  ATIVO: {
    key: 'ATIVO',
    label: 'Ativo',
    badgeClass:
      'bg-sky-500/15 text-sky-400 border border-sky-500/30',
    dotClass: 'bg-sky-400',
  },
  EM_PRODUCAO: {
    key: 'EM_PRODUCAO',
    label: 'Em produção',
    badgeClass:
      'bg-amber-500/15 text-amber-400 border border-amber-500/30',
    dotClass: 'bg-amber-400',
  },
  CONFIRMADO: {
    key: 'CONFIRMADO',
    label: 'Confirmado',
    badgeClass:
      'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
    dotClass: 'bg-emerald-400',
  },
  CONCLUIDO: {
    key: 'CONCLUIDO',
    label: 'Concluído',
    badgeClass:
      'bg-zinc-500/15 text-zinc-300 border border-zinc-500/30',
    dotClass: 'bg-zinc-400',
  },
  PAUSADO: {
    key: 'PAUSADO',
    label: 'Pausado',
    badgeClass:
      'bg-orange-500/15 text-orange-400 border border-orange-500/30',
    dotClass: 'bg-orange-400',
  },
  CANCELADO: {
    key: 'CANCELADO',
    label: 'Cancelado',
    badgeClass:
      'bg-rose-500/15 text-rose-400 border border-rose-500/30',
    dotClass: 'bg-rose-400',
  },
};

export const PROJECT_STATUS_OPTIONS = Object.values(PROJECT_STATUS_META);

const cleanText = (value) => stripEmojis(String(value ?? '')).trim();

/**
 * Resolves a talent's display name in PT-BR Title Case across all supported
 * Firestore/normalized talent schemas.
 */
export function resolveProjectTalentName(talent) {
  if (!talent || typeof talent !== 'object') return 'Talento sem nome';
  const candidates = [
    talent.stageName,
    talent.personal?.stageName,
    talent.nomeArtistico,
    talent.fullName,
    talent.personal?.fullName,
    talent.nomeCompleto,
    talent.name,
  ];
  for (const raw of candidates) {
    const cleaned = cleanText(raw);
    if (cleaned) {
      return toBrazilianTitleCase(cleaned) || cleaned;
    }
  }
  return 'Talento sem nome';
}

/**
 * Resolves the best available avatar/thumbnail URL for a talent.
 */
export function resolveProjectTalentPhoto(talent) {
  if (!talent || typeof talent !== 'object') return '';
  const candidates = [
    talent.photoUrl,
    talent.coverUrl,
    talent.photo,
    talent.fotoPerfil,
    talent.profilePhoto,
    Array.isArray(talent.galleryUrls) ? talent.galleryUrls[0] : '',
  ];
  for (const url of candidates) {
    const cleaned = String(url ?? '').trim();
    if (cleaned) return cleaned;
  }
  return '';
}

/**
 * Resolves the talent's agency code (e.g. EV-1234) without emojis.
 */
export function resolveProjectTalentCode(talent) {
  if (!talent || typeof talent !== 'object') return '';
  return cleanText(talent.code || talent.codigo || '');
}

/**
 * Extracts 1-2 uppercase initials from a resolved talent display name.
 */
export function getProjectTalentInitials(displayName) {
  const parts = cleanText(displayName).split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].charAt(0).toLocaleUpperCase('pt-BR');
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toLocaleUpperCase('pt-BR');
}

const normalizeStatus = (rawStatus) => {
  const key = cleanText(rawStatus).toUpperCase().replace(/\s+/g, '_');
  if (PROJECT_STATUS_META[key]) return key;
  return 'ATIVO';
};

const normalizeDeliverables = (rawDeliverables) => {
  if (!Array.isArray(rawDeliverables)) return [];
  return rawDeliverables
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const title = cleanText(item.title ?? item.label ?? '');
      if (!title) return null;
      return {
        id: cleanText(item.id) || `deliv-${idx + 1}`,
        title,
        done: Boolean(item.done),
      };
    })
    .filter(Boolean);
};

const normalizeStringArray = (rawList) => {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set();
  const result = [];
  rawList.forEach((entry) => {
    const val = cleanText(entry);
    if (val && !seen.has(val)) {
      seen.add(val);
      result.push(val);
    }
  });
  return result;
};

const toMillisSafe = (ts) => {
  if (!ts) return 0;
  if (typeof ts?.toMillis === 'function') return ts.toMillis();
  if (typeof ts?.seconds === 'number') return ts.seconds * 1000;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'string' || typeof ts === 'number') {
    const parsed = new Date(ts).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
};

export function normalizeProject(docSnap) {
  if (!docSnap) return null;
  const raw = typeof docSnap.data === 'function' ? docSnap.data() : docSnap;
  if (!raw || typeof raw !== 'object') return null;

  const id = cleanText(docSnap.id ?? raw.id);
  const status = normalizeStatus(raw.status);

  return {
    id,
    name: cleanText(raw.name ?? raw.projectName ?? ''),
    clientName: cleanText(raw.clientName ?? raw.client ?? ''),
    producer: cleanText(raw.producer ?? ''),
    status,
    startDate: cleanText(raw.startDate ?? ''),
    endDate: cleanText(raw.endDate ?? ''),
    description: cleanText(raw.description ?? ''),
    responsibleBooker: cleanText(raw.responsibleBooker ?? ''),
    linkedPackageTokens: normalizeStringArray(raw.linkedPackageTokens),
    linkedTalentIds: normalizeStringArray(raw.linkedTalentIds),
    deliverables: normalizeDeliverables(raw.deliverables),
    createdBy: cleanText(raw.createdBy ?? ''),
    createdAt: raw.createdAt ?? null,
    updatedAt: raw.updatedAt ?? null,
  };
}

export function computeProjectProgress(project) {
  if (!project) return 0;
  const deliverables = Array.isArray(project.deliverables)
    ? project.deliverables
    : [];
  if (deliverables.length > 0) {
    const doneCount = deliverables.filter((d) => Boolean(d?.done)).length;
    return Math.round((doneCount / deliverables.length) * 100);
  }
  return project.status === 'CONCLUIDO' ? 100 : 0;
}

export function formatProjectDateBr(dateStr) {
  const clean = cleanText(dateStr);
  if (!clean) return '';
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  return clean;
}

export function subscribeProjects(onData, onError) {
  if (!auth.currentUser) {
    return () => {};
  }

  const colRef = collection(db, PROJECTS_COLLECTION);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => normalizeProject(d))
        .filter(Boolean)
        .sort((a, b) => {
          const timeB = toMillisSafe(b.updatedAt) || toMillisSafe(b.createdAt);
          const timeA = toMillisSafe(a.updatedAt) || toMillisSafe(a.createdAt);
          return timeB - timeA;
        });
      onData?.(items);
    },
    (err) => {
      console.error('[projectsService] Erro ao assinar projetos:', {
        code: err?.code,
        message: err?.message,
        err,
      });
      onError?.(err);
    }
  );
}

export async function createProject(payload = {}, actor = null) {
  const actorName = cleanText(
    actor?.displayName || actor?.name || actor?.email || 'Equipe Évora'
  );

  const name = cleanText(payload.name);
  if (!name) {
    throw new Error('O nome do projeto é obrigatório.');
  }

  const docPayload = {
    name,
    clientName: cleanText(payload.clientName),
    producer: cleanText(payload.producer),
    status: normalizeStatus(payload.status),
    startDate: cleanText(payload.startDate),
    endDate: cleanText(payload.endDate),
    description: cleanText(payload.description),
    responsibleBooker: cleanText(payload.responsibleBooker) || actorName,
    linkedPackageTokens: normalizeStringArray(payload.linkedPackageTokens),
    linkedTalentIds: normalizeStringArray(payload.linkedTalentIds),
    deliverables: normalizeDeliverables(payload.deliverables),
    createdBy: actorName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = await addDoc(collection(db, PROJECTS_COLLECTION), docPayload);
    return ref.id;
  } catch (err) {
    console.error('[projectsService] Erro ao criar projeto:', {
      code: err?.code,
      message: err?.message,
      err,
    });
    throw err;
  }
}

export async function updateProject(projectId, updates = {}, actor = null) {
  const id = cleanText(projectId);
  if (!id) {
    throw new Error('ID do projeto inválido.');
  }

  const patch = {
    updatedAt: serverTimestamp(),
  };

  if (updates.name !== undefined) {
    const cleanName = cleanText(updates.name);
    if (!cleanName) {
      throw new Error('O nome do projeto é obrigatório.');
    }
    patch.name = cleanName;
  }
  if (updates.clientName !== undefined) {
    patch.clientName = cleanText(updates.clientName);
  }
  if (updates.producer !== undefined) {
    patch.producer = cleanText(updates.producer);
  }
  if (updates.status !== undefined) {
    patch.status = normalizeStatus(updates.status);
  }
  if (updates.startDate !== undefined) {
    patch.startDate = cleanText(updates.startDate);
  }
  if (updates.endDate !== undefined) {
    patch.endDate = cleanText(updates.endDate);
  }
  if (updates.description !== undefined) {
    patch.description = cleanText(updates.description);
  }
  if (updates.responsibleBooker !== undefined) {
    patch.responsibleBooker = cleanText(updates.responsibleBooker);
  }
  if (updates.linkedPackageTokens !== undefined) {
    patch.linkedPackageTokens = normalizeStringArray(
      updates.linkedPackageTokens
    );
  }
  if (updates.linkedTalentIds !== undefined) {
    patch.linkedTalentIds = normalizeStringArray(updates.linkedTalentIds);
  }
  if (updates.deliverables !== undefined) {
    patch.deliverables = normalizeDeliverables(updates.deliverables);
  }
  if (actor) {
    const actorName = cleanText(
      actor?.displayName || actor?.name || actor?.email || ''
    );
    if (actorName) {
      patch.updatedBy = actorName;
    }
  }

  try {
    await updateDoc(doc(db, PROJECTS_COLLECTION, id), patch);
  } catch (err) {
    console.error('[projectsService] Erro ao atualizar projeto:', {
      projectId: id,
      code: err?.code,
      message: err?.message,
      err,
    });
    throw err;
  }
}

export async function deleteProject(projectId) {
  const id = cleanText(projectId);
  if (!id) {
    throw new Error('ID do projeto inválido.');
  }
  try {
    await deleteDoc(doc(db, PROJECTS_COLLECTION, id));
  } catch (err) {
    console.error('[projectsService] Erro ao excluir projeto:', {
      projectId: id,
      code: err?.code,
      message: err?.message,
      err,
    });
    throw err;
  }
}
