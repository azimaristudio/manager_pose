import React, { useCallback, useEffect, useRef, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../../../firebase';
import SettingsListConfig from '../SettingsListConfig';

const ACCOUNTING_SETTINGS_COLLECTION = 'app_settings';
const ACCOUNTING_SETTINGS_DOC_ID = 'accounting_settings';

const LEGACY_SEED_DEFAULT_KEYS = new Set([
  'cartao de credito',
  'cheque bancario',
  'dinheiro',
  'transferencia bancaria',
]);

export const DEFAULT_PAYMENT_METHODS = [
  { id: 'pm-1', name: 'Cartão de Crédito', label: 'Cartão de Crédito', isDefault: false },
  { id: 'pm-2', name: 'Cheque Bancário', label: 'Cheque Bancário', isDefault: false },
  { id: 'pm-3', name: 'Dinheiro', label: 'Dinheiro', isDefault: false },
  { id: 'pm-4', name: 'Transferência Bancária', label: 'Transferência Bancária', isDefault: false },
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

function isPixItem(item) {
  return item?.id === 'pm-5' || normalizeKey(item?.label ?? item?.name) === 'pix';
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

  if (migrations?.v1_pix_only_default) {
    return { items, needsPersist: labelChanged };
  }

  const pixItem = items.find(isPixItem);
  const hasLegacySeedDefaults =
    Boolean(pixItem && !pixItem.isDefault) &&
    items.some(
      (item) =>
        item.isDefault &&
        LEGACY_SEED_DEFAULT_KEYS.has(normalizeKey(item.label ?? item.name))
    );

  items = items.map((item) => {
    if (isChequeBancarioItem(item)) {
      return { ...item, isDefault: false };
    }
    if (hasLegacySeedDefaults) {
      if (isPixItem(item)) {
        return { ...item, isDefault: true };
      }
      if (LEGACY_SEED_DEFAULT_KEYS.has(normalizeKey(item.label ?? item.name))) {
        return { ...item, isDefault: false };
      }
    }
    return item;
  });

  if (!items.some((item) => item.isDefault)) {
    items = items.map((item) =>
      isPixItem(item) ? { ...item, isDefault: true } : item
    );
  }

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
                v1_pix_only_default: true,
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
            v1_pix_only_default: true,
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
      defaultTagText="default"
      showInfoBanner={false}
      selectionLabel="Selection"
      showDefaultAction={true}
      placeholder="Digite um novo método de pagamento"
      saveButtonLabel="SALVAR"
    />
  );
}
