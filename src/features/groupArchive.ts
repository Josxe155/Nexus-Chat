import { zipSync, strToU8 } from 'fflate';
import type { Message } from '../types';
import { openMediaDB, localMediaKeys } from './mediaCache';
import { eligibleMedia } from './groupInfoModel';

export function archiveName(item: Message, index: number) {
  const name = (item.fileName || item.type).replace(/[^\p{L}\p{N}_. -]/gu, '_').slice(-100);
  return 'archivos/' + String(index + 1).padStart(4, '0') + '-' + name;
}
export async function groupArchive(
  uid: string,
  lines: string[],
  attachments: Message[],
  active: () => boolean,
) {
  const db = await openMediaDB(uid);
  const parts: Record<string, Uint8Array> = {};
  let bytes = 0,
    missing = 0;
  try {
    for (const [i, item] of attachments.entries()) {
      if (!active()) throw Error('Se canceló la exportación.');
      if (!eligibleMedia(item)) continue;
      let blob: Blob | undefined;
      for (const key of localMediaKeys(item)) {
        const value = await new Promise<unknown>((resolve, reject) => {
          const request = db.transaction('files').objectStore('files').get(key);
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        if (value instanceof Blob) {
          blob = value;
          break;
        }
      }
      if (!blob) {
        missing++;
        continue;
      }
      bytes += blob.size;
      if (bytes > 48 * 1024 * 1024)
        throw Error(
          'Las copias locales superan 48 MB. Exporta sin archivos o guarda los archivos por separado.',
        );
      parts[archiveName(item, i)] = new Uint8Array(await blob.arrayBuffer());
    }
  } finally {
    db.close();
  }
  const note = missing ? '\n\nArchivos sin copia local: ' + missing : '';
  parts['conversacion-nexus.txt'] = strToU8(lines.join('\n') + note);
  const zip = zipSync(parts, { level: 0 });
  return new Blob([zip.slice().buffer], { type: 'application/zip' });
}
