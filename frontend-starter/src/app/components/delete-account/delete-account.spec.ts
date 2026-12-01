import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../shared/services/auth.service';
import { NotificationService } from '../../shared/services/notification.service';
import { DeleteAccountComponent } from './delete-account';

describe('DeleteAccountComponent', () => {
  let fixture: ComponentFixture<DeleteAccountComponent>;
  let http: HttpTestingController;
  let auth: AuthService;
  let navigate: ReturnType<typeof vi.spyOn>;
  let dialogAnswer: boolean | undefined;
  const dialog = { open: vi.fn() };
  const notifications = { success: vi.fn(), error: vi.fn() };
  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;

  async function fillAndSubmit(password: string, understood: boolean): Promise<void> {
    const input = el().querySelector<HTMLInputElement>('input[type="password"]') as HTMLInputElement;
    input.value = password;
    input.dispatchEvent(new Event('input'));
    const box = el().querySelector<HTMLInputElement>('input[type="checkbox"]') as HTMLInputElement;
    if (box.checked !== understood) box.click();
    el().querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => {
    localStorage.clear();
    dialogAnswer = true;
    dialog.open.mockReset();
    dialog.open.mockImplementation(() => ({ afterClosed: () => of(dialogAnswer) }));
    notifications.success.mockReset();
    notifications.error.mockReset();
    vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: MatDialog, useValue: dialog },
        { provide: NotificationService, useValue: notifications },
      ],
    });
    auth = TestBed.inject(AuthService);
    auth.token.set('fake-token-for-tests');
    localStorage.setItem('gpc_token', 'fake-token-for-tests');
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(DeleteAccountComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('sans mot de passe ou sans la case cochée : message, aucune confirmation ni requête', async () => {
    await fillAndSubmit('', true);
    await fillAndSubmit('Test1234!', false);
    expect(dialog.open).not.toHaveBeenCalled();
    expect(el().querySelector('[role="alert"]')?.textContent).toContain('cochez la case de confirmation');
  });

  it('confirmation refusée : rien n’est supprimé', async () => {
    dialogAnswer = false;
    await fillAndSubmit('Test1234!', true);
    expect(dialog.open).toHaveBeenCalledOnce();
    http.expectNone('/api/users/me');
  });

  it('confirmée : DELETE /api/users/me avec le mot de passe, session fermée, retour à la connexion', async () => {
    await fillAndSubmit('Test1234!', true);
    expect(dialog.open.mock.calls[0][1].data.title).toBe('Supprimer définitivement votre compte ?');

    const req = http.expectOne('/api/users/me');
    expect(req.request.method).toBe('DELETE');
    expect(req.request.body).toEqual({ password: 'Test1234!' });
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(auth.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('gpc_token')).toBeNull();
    expect(notifications.success).toHaveBeenCalledWith('Votre compte et toutes vos pistes ont été supprimés.');
    expect(navigate).toHaveBeenCalledWith('/login');
  });

  it('mot de passe incorrect (403) : message, session gardée, formulaire réactivé', async () => {
    await fillAndSubmit('mauvais', true);
    http.expectOne('/api/users/me').flush({ message: 'Mot de passe incorrect' }, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Mot de passe incorrect (HTTP 403)');
    expect(auth.isAuthenticated()).toBe(true);
    expect(el().querySelector<HTMLInputElement>('input[type="password"]')?.disabled).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('compte supprimé mais fichiers restés (500 accountDeleted) : traité comme une suppression, avec l’avertissement', async () => {
    await fillAndSubmit('Test1234!', true);
    http.expectOne('/api/users/me').flush(
      { message: 'Compte supprimé, mais 1 fichier(s) audio n’ont pas pu être effacés du serveur', accountDeleted: true },
      { status: 500, statusText: 'Server Error' },
    );

    expect(auth.isAuthenticated()).toBe(false);
    expect(notifications.error).toHaveBeenCalledWith(expect.stringContaining('Compte supprimé'));
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
