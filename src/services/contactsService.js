import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { stripEmojis } from '../utils/fichaValidation';

export const CONTACTS_COLLECTION = 'contacts';

export const EMPTY_CONTACTS_DATA = {
  clientes: [],
  fornecedores: [],
  outros: [],
};

export function normalizeContactGroup(group) {
  if (group === 'clientes' || group === 'fornecedores' || group === 'outros') {
    return group;
  }
  return 'fornecedores';
}

function sanitizeContactPayload(groupKey, contactObj = {}) {
  const group = normalizeContactGroup(groupKey || contactObj.group);
  const { id: _ignoredId, createdAt: _ignoredCreatedAt, ...rest } = contactObj;

  return {
    ...rest,
    group,
    name: stripEmojis(String(contactObj.name || '')).trim() || 'Novo Contato',
    category: stripEmojis(String(contactObj.category || 'Agencia')).trim(),
    location: stripEmojis(String(contactObj.location || '')).trim(),
    booker: stripEmojis(String(contactObj.booker || '')).trim(),
    reputation: stripEmojis(String(contactObj.reputation || '')).trim(),
    reputationNotes: stripEmojis(String(contactObj.reputationNotes || '')).trim(),
    notes: stripEmojis(String(contactObj.notes || '')).trim(),
    address: stripEmojis(String(contactObj.address || '')).trim(),
    website: stripEmojis(String(contactObj.website || '')).trim(),
    updatedAt: serverTimestamp(),
  };
}

export function subscribeToContacts(onData, onError) {
  if (!auth.currentUser) {
    onData?.({
      clientes: [],
      fornecedores: [],
      outros: [],
    });
    return () => {};
  }
  return onSnapshot(
    collection(db, CONTACTS_COLLECTION),
    (snapshot) => {
      const grouped = {
        clientes: [],
        fornecedores: [],
        outros: [],
      };

      snapshot.forEach((docSnap) => {
        const data = docSnap.data() || {};
        const group = normalizeContactGroup(data.group);
        grouped[group].push({
          ...data,
          id: docSnap.id,
          group,
        });
      });

      Object.keys(grouped).forEach((key) => {
        grouped[key].sort((a, b) =>
          String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR')
        );
      });

      onData(grouped);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export async function saveContactToFirestore(groupKey, contactObj, { isEdit = false } = {}) {
  const group = normalizeContactGroup(groupKey || contactObj?.group);
  const payload = sanitizeContactPayload(group, contactObj);

  if (isEdit && contactObj?.id) {
    await setDoc(doc(db, CONTACTS_COLLECTION, contactObj.id), payload, {
      merge: true,
    });
    return {
      ...contactObj,
      ...payload,
      id: contactObj.id,
      group,
    };
  }

  const ref = await addDoc(collection(db, CONTACTS_COLLECTION), {
    ...payload,
    createdAt: serverTimestamp(),
  });

  return {
    ...contactObj,
    ...payload,
    id: ref.id,
    group,
  };
}

export async function deleteContactFromFirestore(contactId) {
  if (!contactId || typeof contactId !== 'string') {
    throw new Error('ID do contato inválido para exclusão.');
  }
  await deleteDoc(doc(db, CONTACTS_COLLECTION, contactId));
}

export async function updateContactBookerInFirestore(contactId, newBooker) {
  if (!contactId || typeof contactId !== 'string') {
    throw new Error('ID do contato inválido para atualizar o booker.');
  }
  await updateDoc(doc(db, CONTACTS_COLLECTION, contactId), {
    booker: stripEmojis(String(newBooker || '')).trim(),
    updatedAt: serverTimestamp(),
  });
}
