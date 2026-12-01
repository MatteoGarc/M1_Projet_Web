import { Page } from '@playwright/test';
import { expect, test, uploadTrack } from './fixtures';

/**
 * Page Paramètres à travers le vrai backend : apparence (enregistrée dans
 * le navigateur), préférences de la bibliothèque et gestion du compte.
 */

const rootColor = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);

async function logInWith(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mot de passe').fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
}

test.describe('Paramètres', () => {
  test('thème sombre et accent : appliqués aussitôt, conservés après rechargement, y compris sur la connexion', async ({ signedInPage: page }) => {
    await page.goto('/settings');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'light');
    const light = await rootColor(page);

    await page.getByRole('radio', { name: 'Sombre' }).check();
    await page.getByRole('radio', { name: 'Violet' }).check();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).toHaveAttribute('data-accent', 'violet');
    expect(await rootColor(page)).not.toBe(light);

    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('radio', { name: 'Sombre' })).toBeChecked();

    await page.goto('/login');
    await expect(html).toHaveAttribute('data-theme', 'dark');
  });

  test.describe('système en thème sombre', () => {
    test.use({ colorScheme: 'dark' });

    test('« Selon le système » suit le réglage du système', async ({ signedInPage: page }) => {
      await page.goto('/settings');
      await page.getByRole('radio', { name: 'Selon le système' }).check();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
      await expect(page.getByText('Votre système demande actuellement le thème sombre.')).toBeVisible();
    });
  });

  test('pistes par page : une valeur fixe (10) remplace le mode automatique', async ({ signedInPage: page, account, request }) => {
    // 7 pistes : 2 pages en automatique sur cet écran (6 par page), 1 seule à 10 par page.
    for (let i = 1; i <= 7; i++) await uploadTrack(request, account, `Piste ${i}`);
    await page.goto('/settings');
    await expect(page.getByText('Ici, sur un écran moyen : 6 pistes.')).toBeVisible();
    await page.getByLabel('Pistes affichées par page').selectOption('10');

    await page.getByRole('link', { name: 'Backing tracks' }).click();
    await expect(page.getByText('Page 1 / 1')).toBeVisible();
    await expect(page.locator('app-track-card')).toHaveCount(7);
  });

  test('changer son mot de passe : seul le nouveau permet ensuite de se connecter', async ({ signedInPage: page, account }) => {
    await page.goto('/settings');
    const form = page.locator('form').filter({ has: page.getByRole('heading', { name: 'Mot de passe', exact: true }) });
    await form.getByLabel('Mot de passe actuel').fill(account.password);
    // Expression sensible à la casse : ne vise pas « Confirmer le nouveau mot de passe ».
    await form.getByLabel(/Nouveau mot de passe/).fill('NouveauSecret123!');
    await form.getByLabel('Confirmer le nouveau mot de passe').fill('NouveauSecret123!');
    await form.getByRole('button', { name: 'Modifier le mot de passe' }).click();
    await expect(form.getByRole('status')).toHaveText('Mot de passe modifié.');

    await page.getByRole('button', { name: 'Déconnexion' }).click();
    await logInWith(page, account.email, account.password);
    await expect(page.locator('.error')).toHaveText('Identifiants incorrects');
    await logInWith(page, account.email, 'NouveauSecret123!');
    await expect(page).toHaveURL(/\/tracks$/);
  });

  test('changer son email : la connexion se fait ensuite avec la nouvelle adresse', async ({ signedInPage: page, account }) => {
    const email = `nouvelle-${Date.now()}@example.com`;
    await page.goto('/settings');
    const form = page.locator('form').filter({ has: page.getByRole('heading', { name: 'Adresse email' }) });
    await form.getByLabel('Nouvelle adresse email').fill(email);
    await form.getByLabel('Mot de passe actuel').fill(account.password);
    await form.getByRole('button', { name: 'Modifier l’email' }).click();
    await expect(form.getByRole('status')).toHaveText(`Adresse email modifiée : ${email}.`);

    await page.getByRole('button', { name: 'Déconnexion' }).click();
    await logInWith(page, email, account.password);
    await expect(page).toHaveURL(/\/tracks$/);
  });

  test('supprimer son compte : confirmation, retour à la connexion, compte et pistes effacés', async ({ signedInPage: page, account, request }) => {
    await uploadTrack(request, account, 'Piste à effacer');
    await page.goto('/settings');

    const zone = page.getByRole('article', { name: 'Zone de danger' });
    await zone.getByLabel('Mot de passe actuel').fill(account.password);
    await zone.getByLabel('Je comprends que cette action est irréversible.').check();
    await zone.getByRole('button', { name: 'Supprimer définitivement mon compte' }).click();

    const dialog = page.getByRole('dialog', { name: 'Supprimer définitivement votre compte ?' });
    await expect(dialog.getByRole('button', { name: 'Annuler' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Supprimer mon compte' }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText('Votre compte et toutes vos pistes ont été supprimés.')).toBeVisible();
    const login = await request.post('/api/auth/login', { data: { email: account.email, password: account.password } });
    expect(login.status()).toBe(401);
  });
});
