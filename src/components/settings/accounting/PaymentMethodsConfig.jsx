import React, { useCallback, useEffect, useRef, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../../../firebase';
import SettingsListConfig from '../SettingsListConfig';

const ACCOUNTING_SETTINGS_COLLECTION = 'app_settings';
const ACCOUNTING_SETTINGS_DOC_ID = 'accounting_settings';

const DEFAULT_PRESET_KEYS = new Set([
  'cartao de credito',
  'dinheiro',
  'transferencia bancaria',
  'pix',
]);

export const DEFAULT_PAYMENT_METHODS = [
  { id: 'pm-1', name: 'Cartão de Crédito', label: 'Cartão de Crédito', isDefault: true },
  { id: 'pm-2', name: 'Cheque Bancário', label: 'Cheque Bancário', isDefault: false },
  { id: 'pm-3', name: 'Dinheiro', label: 'Dinheiro', isDefault: true },
  { id: 'pm-4', name: 'Transferência Bancária', label: 'Transferência Bancária', isDefault: true },
  { id: 'pm-5', name: 'Pix', label: 'Pix', isDefault: true },
];

function normalizeKey(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function isChequeBancarioItem(item) {
  return (
    item?.id === 'pm-2' ||
    normalizeKey(item?.label ?? item?.name) === 'cheque bancario'
  );
}

export function migratePaymentMethods(rawItems, migrations = {}) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { items: DEFAULT_PAYMENT_METHODS, needsPersist: false };
  }

  let labelChanged = false;
  let items = rawItems.map((item) => {
    const rawLabel = String(item?.label ?? item?.name ?? '').trim();
    const normalizedLabel = normalizeKey(rawLabel) === 'pix' ? 'Pix' : rawLabel;
    if (normalizedLabel !== item?.label || normalizedLabel !== item?.name) {
      labelChanged = true;
    }
    return {
      ...item,
      name: normalizedLabel,
      label: normalizedLabel,
      isDefault: Boolean(item?.isDefault),
    };
  });

  if (migrations?.v2_cheque_non_default_others_default) {
    return { items, needsPersist: labelChanged };
  }

  items = items.map((item) => {
    if (isChequeBancarioItem(item)) {
      return { ...item, isDefault: false };
    }
    if (DEFAULT_PRESET_KEYS.has(normalizeKey(item.label ?? item.name))) {
      return { ...item, isDefault: true };
    }
    return item;
  });

  return { items, needsPersist: true };
}

export default function PaymentMethodsConfig() {
  const [items, setItems] = useState(DEFAULT_PAYMENT_METHODS);
  const [saving, setSaving] = useState(false);
  const migrationPersistedRef = useRef(false);

  useEffect(() => {
    const settingsRef = doc(
      db,
      ACCOUNTING_SETTINGS_COLLECTION,
      ACCOUNTING_SETTINGS_DOC_ID
    );

    const unsubscribe = onSnapshot(
      settingsRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          setItems(DEFAULT_PAYMENT_METHODS);
          return;
        }

        const data = snapshot.data() || {};
        const migrations = data.migrations || {};
        const { items: migratedItems, needsPersist } = migratePaymentMethods(
          data.paymentMethods,
          migrations
        );

        setItems(migratedItems);

        if (needsPersist && !migrationPersistedRef.current) {
          migrationPersistedRef.current = true;
          setDoc(
            settingsRef,
            {
              paymentMethods: migratedItems,
              migrations: {
                ...migrations,
                v2_cheque_non_default_others_default: true,
              },
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          ).catch(() => {
            migrationPersistedRef.current = false;
          });
        }
      },
      () => {
        setItems(DEFAULT_PAYMENT_METHODS);
      }
    );

    return () => unsubscribe();
  }, []);

  const handleSaveItems = useCallback(async (nextItems) => {
    setItems(nextItems);
    setSaving(true);
    try {
      const settingsRef = doc(
        db,
        ACCOUNTING_SETTINGS_COLLECTION,
        ACCOUNTING_SETTINGS_DOC_ID
      );
      await setDoc(
        settingsRef,
        {
          paymentMethods: nextItems,
          migrations: {
            v2_cheque_non_default_others_default: true,
          },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } finally {
      setSaving(false);
    }
  }, []);

  const handleResetDefaults = useCallback(async () => {
    await handleSaveItems(DEFAULT_PAYMENT_METHODS);
  }, [handleSaveItems]);

  return (
    <SettingsListConfig
      title="Métodos de Pagamento"
      items={items}
      onChange={handleSaveItems}
      onResetDefaults={handleResetDefaults}
      saving={saving}
      inputType="checkbox"
      defaultTagText="padrão"
      showInfoBanner={false}
      selectionLabel="Selection"
      showDefaultAction={true}
      placeholder="Digite um novo método de pagamento"
      saveButtonLabel="SALVAR"
    />
  );
}
