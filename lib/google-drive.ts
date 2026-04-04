import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';

import type { ExportPayload } from '@/db';

const DRIVE_FILE_NAME = 'pocket-budget-backup.json';
const DRIVE_MIME_TYPE = 'application/json';
const DRIVE_APP_DATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

export type GoogleDriveConfig = {
  iosClientId?: string;
  androidClientId?: string;
  webClientId?: string;
  clientId?: string;
};

export type GoogleUserSession = {
  accessToken: string;
  expiresAt?: number;
  email?: string | null;
  name?: string | null;
  picture?: string | null;
};

type DriveFileEntry = {
  id: string;
  name?: string;
  modifiedTime?: string;
};

function requireConfig(config: GoogleDriveConfig) {
  if (!config.iosClientId && !config.androidClientId && !config.webClientId && !config.clientId) {
    throw new Error('Google client IDs are not configured.');
  }
}

export function getDriveScope() {
  return DRIVE_APP_DATA_SCOPE;
}

export async function uploadBackupToDrive(session: GoogleUserSession, payload: ExportPayload) {
  const metadata = {
    name: DRIVE_FILE_NAME,
    parents: ['appDataFolder'],
  };
  const body = JSON.stringify(payload, null, 2);
  const boundary = `boundary-${Date.now()}`;
  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${DRIVE_MIME_TYPE}; charset=UTF-8`,
    '',
    body,
    `--${boundary}--`,
    '',
  ].join('\r\n');

  const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (!response.ok) {
    throw new Error(`Drive upload failed (${response.status}).`);
  }

  return (await response.json()) as { id: string; modifiedTime?: string };
}

async function listAppDataFiles(session: GoogleUserSession) {
  const query = encodeURIComponent(`name='${DRIVE_FILE_NAME}' and trashed=false`);
  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&spaces=appDataFolder&fields=files(id,name,modifiedTime)`,
    {
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Drive lookup failed (${response.status}).`);
  }

  const data = (await response.json()) as { files?: DriveFileEntry[] };
  return data.files ?? [];
}

export async function downloadBackupFromDrive(session: GoogleUserSession) {
  const files = await listAppDataFiles(session);
  const latest = files[0];

  if (!latest?.id) {
    return null;
  }

  const response = await fetch(`https://www.googleapis.com/drive/v3/files/${latest.id}?alt=media`, {
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Drive download failed (${response.status}).`);
  }

  return (await response.json()) as ExportPayload;
}

export async function writeBackupPreviewFile(filename: string, payload: unknown) {
  if (!FileSystem.documentDirectory) {
    throw new Error('A writable document directory is not available on this device.');
  }

  const uri = `${FileSystem.documentDirectory}${filename}`;
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(payload, null, 2));
  return uri;
}

export function getGoogleDriveConfig() {
  const extra = Constants.expoConfig?.extra as GoogleDriveConfig | undefined;

  return {
    iosClientId: extra?.iosClientId,
    androidClientId: extra?.androidClientId,
    webClientId: extra?.webClientId,
    clientId: extra?.clientId,
  };
}

export function assertDriveConfig(config: GoogleDriveConfig) {
  requireConfig(config);
  return config;
}
