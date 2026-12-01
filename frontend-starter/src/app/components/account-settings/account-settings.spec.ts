import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { User } from '../../shared/models/user.model';
import { AuthService } from '../../shared/services/auth.service';
import { AccountSettingsComponent } from './account-settings';

describe('AccountSettingsComponent', () => {
  let fixture: ComponentFixture<AccountSettingsComponent>;
  let http: HttpTestingController;
  let auth: AuthService;
  const user: User = { id: 'u1', name: 'Alice', email: 'alice@example.com', createdAt: '2026-01-15T10:00:00.000Z' };
  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const form = (index: number) => el().querySelectorAll('form')[index] as HTMLFormElement;
  const fill = (formIndex: number, values: string[]) => {
    const inputs = form(formIndex).querySelectorAll('input');
    values.forEach((value, i) => {
      inputs[i].value = value;
      inputs[i].dispatchEvent(new Event('input'));
    });
  };
  const submit = async (formIndex: number) => {
    form(formIndex).querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const message = (formIndex: number) => form(formIndex).querySelector('.message')?.textContent?.trim();

  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AccountSettingsComponent);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('attend le profil, puis préremplit le nom et affiche l’email', () => {
    fixture.detectChanges();
    expect(el().textContent).toContain('Chargement du profil');

    auth.currentUser.set(user);
    fixture.detectChanges();
    expect(el().textContent).toContain('alice@example.com');
    expect(form(0).querySelector('input')?.value).toBe('Alice');
  });

  it('nom : PUT /api/users/me, puis message de succès ; un nom trop court est refusé sans requête', async () => {
    auth.currentUser.set(user);
    fixture.detectChanges();

    fill(0, [' A ']);
    await submit(0);
    http.expectNone('/api/users/me');
    expect(message(0)).toBe('Le nom doit contenir au moins 2 caractères.');

    fill(0, ['  Alice Martin ']);
    await submit(0);
    const req = http.expectOne('/api/users/me');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ name: 'Alice Martin' });
    req.flush({ ...user, name: 'Alice Martin' });
    fixture.detectChanges();
    expect(message(0)).toBe('Nom enregistré.');
    expect(auth.currentUser()?.name).toBe('Alice Martin');
  });

  it('email : validation locale, puis PUT /api/users/me/email et nouveau token mémorisé', async () => {
    auth.currentUser.set(user);
    fixture.detectChanges();

    fill(1, ['pas-un-email', 'Test1234!']);
    await submit(1);
    http.expectNone('/api/users/me/email');
    expect(message(1)).toContain('adresse email valide');

    fill(1, [' nouvelle@example.com ', 'Test1234!']);
    await submit(1);
    const req = http.expectOne('/api/users/me/email');
    expect(req.request.body).toEqual({ email: 'nouvelle@example.com', password: 'Test1234!' });
    req.flush({ token: 'new-fake-token', user: { ...user, email: 'nouvelle@example.com' } });
    fixture.detectChanges();

    expect(message(1)).toBe('Adresse email modifiée : nouvelle@example.com.');
    expect(auth.token()).toBe('new-fake-token');
    expect(form(1).querySelectorAll('input')[1].value).toBe('');
  });

  it('email : mot de passe incorrect (403) → message du serveur, mot de passe effacé, session gardée', async () => {
    auth.token.set('kept-token');
    auth.currentUser.set(user);
    fixture.detectChanges();

    fill(1, ['nouvelle@example.com', 'mauvais']);
    await submit(1);
    http.expectOne('/api/users/me/email').flush({ message: 'Mot de passe incorrect' }, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(message(1)).toBe('Mot de passe incorrect (HTTP 403)');
    expect(form(1).querySelectorAll('input')[0].value).toBe('nouvelle@example.com');
    expect(form(1).querySelectorAll('input')[1].value).toBe('');
    expect(auth.token()).toBe('kept-token');
  });

  it('mot de passe : confirmation différente et longueur vérifiées avant tout envoi', async () => {
    auth.currentUser.set(user);
    fixture.detectChanges();

    fill(2, ['Test1234!', 'Nouveau123!', 'Nouveau124!']);
    await submit(2);
    expect(message(2)).toBe('Les deux nouveaux mots de passe ne correspondent pas.');

    fill(2, ['Test1234!', 'court', 'court']);
    await submit(2);
    expect(message(2)).toContain('au moins 8 caractères');
    http.expectNone('/api/users/me/password');
  });

  it('mot de passe : PUT /api/users/me/password puis formulaire vidé', async () => {
    auth.currentUser.set(user);
    fixture.detectChanges();

    fill(2, ['Test1234!', 'Nouveau123!', 'Nouveau123!']);
    await submit(2);
    const req = http.expectOne('/api/users/me/password');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ currentPassword: 'Test1234!', newPassword: 'Nouveau123!' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(message(2)).toBe('Mot de passe modifié.');
    expect([...form(2).querySelectorAll('input')].every((input) => input.value === '')).toBe(true);
  });
});
