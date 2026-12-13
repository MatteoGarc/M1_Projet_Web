import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { ConfirmDialogData } from '../../shared/models/confirm-dialog-data.model';
import { FORM_IDLE, FormStatus } from '../../shared/models/form-status.model';
import { AuthService } from '../../shared/services/auth.service';
import { NotificationService } from '../../shared/services/notification.service';
import { httpErrorMessage } from '../../shared/utils/http-error-message';
import { ConfirmDialogComponent } from '../confirm-dialog/confirm-dialog';
import { FormStatusComponent } from '../form-status/form-status';

/**
 * « Zone de danger » des Paramètres : suppression définitive du compte.
 *
 * Trois garde-fous avant la requête `DELETE /api/users/me` :
 * 1. le mot de passe actuel (vérifié par le serveur) ;
 * 2. une case « je comprends » ;
 * 3. une boîte de confirmation, dont le focus est sur « Annuler ».
 */
@Component({
  selector: 'app-delete-account',
  imports: [ReactiveFormsModule, FormStatusComponent],
  templateUrl: './delete-account.html',
  styleUrl: './delete-account.css',
})
export class DeleteAccountComponent {
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  readonly form = new FormGroup({
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    understood: new FormControl(false, { nonNullable: true, validators: [Validators.requiredTrue] }),
  });
  readonly status = signal<FormStatus>(FORM_IDLE);

  submit(): void {
    if (this.status().status === 'saving') return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.status.set({ status: 'error', message: 'Saisissez votre mot de passe et cochez la case de confirmation.' });
      return;
    }

    const data: ConfirmDialogData = {
      title: 'Supprimer définitivement votre compte ?',
      message: 'Votre profil, toutes vos pistes et leurs fichiers audio seront effacés du serveur. Cette action est irréversible.',
      confirmLabel: 'Supprimer mon compte',
    };
    this.dialog
      .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, {
        data,
        ariaModal: true,
        autoFocus: 'first-tabbable',
        restoreFocus: true,
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed === true) {
          this.deleteAccount();
        } else {
          console.debug('[DeleteAccount] Suppression du compte annulée');
        }
      });
  }

  private deleteAccount(): void {
    this.status.set({ status: 'saving' });
    this.form.disable();
    this.auth.deleteAccount(this.form.controls.password.value).subscribe({
      next: () => {
        console.debug('[DeleteAccount] Compte supprimé');
        this.notifications.success('Votre compte et toutes vos pistes ont été supprimés.');
        void this.router.navigateByUrl('/login');
      },
      error: (error: unknown) => {
        // État partiel : le compte n'existe plus, mais des fichiers sont restés
        // sur le serveur. La session est fermée comme après un succès.
        if (error instanceof HttpErrorResponse && error.error?.accountDeleted === true) {
          console.error('[DeleteAccount] Compte supprimé avec des fichiers restants', error);
          this.auth.logout();
          this.notifications.error(String(error.error.message));
          void this.router.navigateByUrl('/login');
          return;
        }
        console.error('[DeleteAccount] Suppression du compte impossible', error);
        this.form.enable();
        this.form.controls.password.reset();
        void httpErrorMessage(error, 'Suppression du compte impossible').then((message) =>
          this.status.set({ status: 'error', message }),
        );
      },
    });
  }
}
