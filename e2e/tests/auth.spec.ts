import { expect, signIn, test, uniqueEmail } from './fixtures';

/**
 * Parcours d'authentification complet, à travers le VRAI backend
 * (Express + MongoDB) : inscription, profil, déconnexion, connexion,
 * erreurs et session expirée.
 */
test.describe('Authentification', () => {
  for (const privatePage of ['/tracks', '/settings', '/record']) {
    test(`sans session, ${privatePage} renvoie vers /login`, async ({ page }) => {
      await page.goto(privatePage);
      await expect(page).toHaveURL(/\/login$/);
      await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
    });
  }

  test('inscription → bibliothèque → paramètres → déconnexion → connexion', async ({ page }) => {
    const email = uniqueEmail('inscription');
    const password = 'MotDePasse123!';

    await page.goto('/register');
    await page.getByLabel('Nom').fill('Alice Guitare');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Mot de passe').fill(password);
    await page.getByRole('button', { name: 'Créer mon compte' }).click();

    await expect(page).toHaveURL(/\/tracks$/);
    const nav = page.getByRole('navigation', { name: 'Navigation principale' });
    await expect(nav.getByText('Alice Guitare')).toBeVisible();

    await nav.getByRole('link', { name: 'Paramètres' }).click();
    await expect(page.getByText(`Connecté en tant que ${email}`)).toBeVisible();

    await nav.getByRole('button', { name: 'Déconnexion' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(nav.getByRole('link', { name: 'Connexion' })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('gpc_token'))).toBeNull();

    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Mot de passe').fill(password);
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page).toHaveURL(/\/tracks$/);
    await expect(page.getByRole('heading', { name: 'Backing tracks', level: 1 })).toBeVisible();
  });

  test('le compte de démonstration fonctionne (mot de passe à saisir)', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByLabel('Mot de passe')).toHaveValue('');
    await page.getByLabel('Mot de passe').fill('Demo1234!');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page).toHaveURL(/\/tracks$/);
  });

  test('mauvais mot de passe : message du serveur, on reste sur /login', async ({ page, account }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(account.email);
    await page.getByLabel('Mot de passe').fill('mauvais-mot-de-passe');
    await page.getByRole('button', { name: 'Se connecter' }).click();

    await expect(page.locator('.error')).toHaveText('Identifiants incorrects');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('email déjà utilisé : message du serveur', async ({ page, account }) => {
    await page.goto('/register');
    await page.getByLabel('Nom').fill('Doublon');
    await page.getByLabel('Email').fill(account.email);
    await page.getByLabel('Mot de passe').fill('MotDePasse123!');
    await page.getByRole('button', { name: 'Créer mon compte' }).click();

    await expect(page.locator('.error')).toHaveText('Email déjà utilisé');
    await expect(page).toHaveURL(/\/register$/);
  });

  test('token invalide ou expiré : la session est fermée et on revient à /login', async ({ page }) => {
    await page.goto('/login');
    await page.evaluate(() => localStorage.setItem('gpc_token', 'jeton.invalide.ou-expire'));

    await page.goto('/tracks');

    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => localStorage.getItem('gpc_token'))).toBeNull();
  });

  test('modifier son nom dans les Paramètres : la modification est enregistrée côté serveur', async ({ page, account }) => {
    await signIn(page, account);
    await page.goto('/settings');
    const form = page.locator('form').filter({ has: page.getByRole('heading', { name: 'Nom affiché' }) });
    await form.getByLabel('Nom').fill('Nom modifié E2E');
    await form.getByRole('button', { name: 'Enregistrer le nom' }).click();
    await expect(form.getByRole('status')).toHaveText('Nom enregistré.');
    const nav = page.getByRole('navigation', { name: 'Navigation principale' });
    await expect(nav.getByText('Nom modifié E2E')).toBeVisible();

    // Rechargement complet : la valeur vient bien du serveur.
    await page.reload();
    await expect(nav.getByText('Nom modifié E2E')).toBeVisible();
    await expect(form.getByLabel('Nom')).toHaveValue('Nom modifié E2E');
  });

  test('l’ancienne adresse /profile mène aux Paramètres', async ({ signedInPage: page }) => {
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole('heading', { name: 'Paramètres', level: 1 })).toBeVisible();
  });
});
