export const inviteLink = (code: string): string => `${location.origin}${location.pathname}?ref=${code}`;

export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';

/** Dosyayı paylaşım menüsüyle yollar; desteklenmiyorsa indirir. */
export async function shareImage(file: File, text: string): Promise<ShareOutcome> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return 'shared';
    } catch {
      return 'cancelled';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  URL.revokeObjectURL(url);
  return 'downloaded';
}
