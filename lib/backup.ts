import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import type { ExportPayload } from '@/db';

const MIME_JSON = 'application/json';

function ensureDocumentDirectory() {
  if (!FileSystem.documentDirectory) {
    throw new Error('A writable document directory is not available on this device.');
  }

  return FileSystem.documentDirectory;
}

export async function shareJsonFile(filename: string, payload: unknown) {
  const directory = ensureDocumentDirectory();
  const uri = `${directory}${filename}`;
  const contents = JSON.stringify(payload, null, 2);

  await FileSystem.writeAsStringAsync(uri, contents);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: MIME_JSON,
      UTI: 'public.json',
      dialogTitle: 'Share JSON file',
    });
  }

  return uri;
}

export async function pickJsonFile() {
  const result = await DocumentPicker.getDocumentAsync({
    type: MIME_JSON,
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled) {
    return null;
  }

  return result.assets[0] ?? null;
}

export async function readPickedJson(uri: string) {
  const raw = await FileSystem.readAsStringAsync(uri);
  return JSON.parse(raw) as ExportPayload;
}

export function createTemplatePayload(): ExportPayload {
  return {
    version: 4,
    exportedAt: new Date().toISOString(),
    budgetSettings: {
      monthlyBudgetCents: 150000,
      updatedAt: new Date().toISOString(),
    },
    appPreferences: {
      textScale: 'medium',
      currencyCode: 'LKR',
      themeMode: 'system',
      updatedAt: new Date().toISOString(),
    },
    categories: ['Food', 'Transport', 'Bills', 'Shopping', 'Health', 'Other', 'Pets'],
    people: [
      {
        id: 'person_self',
        name: 'Me',
        kind: 'self',
        isActive: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'person_partner',
        name: 'Partner',
        kind: 'partner',
        isActive: true,
        createdAt: new Date().toISOString(),
      },
    ],
    transactions: [
      {
        id: 1,
        title: 'Groceries',
        amountCents: 6200,
        type: 'expense',
        paymentStatus: 'paid',
        category: 'Food',
        spentAt: new Date().toISOString(),
        scope: 'mine',
        ownerPersonId: 'person_self',
        createdByPersonId: 'person_self',
        recordedForPersonId: null,
        settlementStatus: 'none',
        parentTransactionId: null,
        notes: null,
        updatedAt: new Date().toISOString(),
      },
    ],
    loanRepayments: [],
    transactionContributions: [],
    transactionShares: [],
  };
}
