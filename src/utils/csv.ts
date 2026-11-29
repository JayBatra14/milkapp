import { Paths, File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export async function exportCsvFile(filename: string, csvContent: string): Promise<void> {
  const file = new File(Paths.document, filename);
  await file.write(csvContent);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/csv',
      dialogTitle: `Export ${filename}`,
      UTI: 'public.comma-separated-values-text',
    });
  }
}
