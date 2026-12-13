import fs from 'node:fs/promises';
import { Download, Page } from '@playwright/test';
import { expect, test, uploadTrack, wavFile } from './fixtures';

/**
 * Export depuis la bibliothèque, à travers le vrai backend :
 * une piste (format d'origine ou convertie dans le navigateur), toute la
 * bibliothèque ou une sélection (archives ZIP construites par le serveur).
 */

/** Noms des fichiers d'une archive ZIP, lus dans son répertoire central. */
function zipEntryNames(zip: Buffer): string[] {
  const end = zip.length - 22;
  expect(zip.readUInt32LE(end), 'fin du répertoire central').toBe(0x06054b50);
  const count = zip.readUInt16LE(end + 10);
  const names: string[] = [];
  let position = zip.readUInt32LE(end + 16);
  for (let i = 0; i < count; i++) {
    expect(zip.readUInt32LE(position)).toBe(0x02014b50);
    const nameLength = zip.readUInt16LE(position + 28);
    const extraLength = zip.readUInt16LE(position + 30);
    const commentLength = zip.readUInt16LE(position + 32);
    names.push(zip.toString('utf8', position + 46, position + 46 + nameLength));
    position += 46 + nameLength + extraLength + commentLength;
  }
  return names;
}

async function downloadAfter(page: Page, action: () => Promise<void>): Promise<{ download: Download; bytes: Buffer }> {
  const pending = page.waitForEvent('download');
  await action();
  const download = await pending;
  return { download, bytes: await fs.readFile(await download.path()) };
}

test.describe('Export', () => {
  test('une piste dans son format d’origine : fichier identique à celui importé', async ({ signedInPage: page, account, request }) => {
    const file = wavFile('blues-la.wav', 0.5);
    await uploadTrack(request, account, 'Blues en La', file);
    await page.goto('/tracks');

    await page.getByRole('button', { name: 'Exporter Blues en La' }).click();
    const dialog = page.getByRole('dialog', { name: 'Exporter « Blues en La »' });
    await expect(dialog.getByRole('radio', { name: /Format d’origine \(WAV\)/ })).toBeChecked();

    const { download, bytes } = await downloadAfter(page, () => dialog.getByRole('button', { name: 'Exporter', exact: true }).click());
    expect(download.suggestedFilename()).toBe('Blues en La.wav');
    expect(bytes.equals(file.buffer)).toBe(true);
    await expect(dialog).toBeHidden();
    await expect(page.getByText('« Blues en La » exportée : Blues en La.wav')).toBeVisible();
  });

  test('une piste WAV convertie en MP3 dans le navigateur', async ({ signedInPage: page, account, request, browserName }) => {
    // Le WebKit de Playwright pour Windows ne décode pas l'audio : la lecture
    // d'une piste y échoue déjà (tracks.spec.ts), la conversion aussi.
    test.skip(browserName === 'webkit' && process.platform === 'win32', 'WebKit pour Windows ne décode pas l’audio');
    await uploadTrack(request, account, 'Funk en Mi', wavFile('funk.wav', 1));
    await page.goto('/tracks');

    await page.getByRole('button', { name: 'Exporter Funk en Mi' }).click();
    const dialog = page.getByRole('dialog', { name: 'Exporter « Funk en Mi »' });
    await dialog.getByRole('radio', { name: /^MP3/ }).check();
    await dialog.getByRole('textbox', { name: 'Nom du fichier' }).fill('Funk converti');

    const { download, bytes } = await downloadAfter(page, () => dialog.getByRole('button', { name: 'Exporter', exact: true }).click());
    expect(download.suggestedFilename()).toBe('Funk converti.mp3');
    // Trame MPEG : mot de synchronisation de 11 bits à 1.
    expect(bytes[0]).toBe(0xff);
    expect(bytes[1] & 0xe0).toBe(0xe0);
  });

  test('toute la bibliothèque en ZIP : une entrée par piste et le manifeste', async ({ signedInPage: page, account, request }) => {
    await uploadTrack(request, account, 'Piste A');
    await uploadTrack(request, account, 'Piste B');
    await page.goto('/tracks');

    const { download, bytes } = await downloadAfter(page, () => page.getByRole('button', { name: 'Tout exporter (ZIP)' }).click());
    expect(download.suggestedFilename()).toMatch(/^guitar-practice-cloud-\d{4}-\d{2}-\d{2}\.zip$/);
    expect(bytes.subarray(0, 4).toString('latin1')).toBe('PK\u0003\u0004');
    expect(zipEntryNames(bytes)).toEqual(['pistes/Piste B.wav', 'pistes/Piste A.wav', 'bibliotheque.csv']);
    await expect(page.getByText(/Archive « guitar-practice-cloud-.+\.zip » téléchargée \(2 pistes\)/)).toBeVisible();
  });

  test('une sélection en ZIP : seules les pistes cochées', async ({ signedInPage: page, account, request }) => {
    for (const title of ['Piste A', 'Piste B', 'Piste C']) await uploadTrack(request, account, title);
    await page.goto('/tracks');

    await page.getByRole('button', { name: 'Sélectionner des pistes' }).click();
    await page.getByRole('checkbox', { name: 'Sélectionner Piste A' }).check();
    await page.getByRole('checkbox', { name: 'Sélectionner Piste C' }).check();
    await expect(page.getByText('2 pistes sélectionnées')).toBeVisible();

    const { bytes } = await downloadAfter(page, () => page.getByRole('button', { name: 'Exporter la sélection (ZIP)' }).click());
    expect(zipEntryNames(bytes)).toEqual(['pistes/Piste C.wav', 'pistes/Piste A.wav', 'bibliotheque.csv']);

    await page.getByRole('button', { name: 'Terminer la sélection' }).click();
    await expect(page.getByRole('checkbox')).toHaveCount(0);
  });
});
