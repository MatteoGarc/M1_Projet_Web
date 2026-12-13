import { Component, effect, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { FORM_IDLE, FormStatus } from '../../shared/models/form-status.model';
import { AuthService } from '../../shared/services/auth.service';
import { httpErrorMessage } from '../../shared/utils/http-error-message';
import { FormStatusComponent } from '../form-status/form-status';

/** Longueur minimale imposée par le backend (`MIN_PASSWORD_LENGTH`). */
const MIN_PASSWORD_LENGTH = 8;

/** Validateur de groupe : le nouveau mot de passe et sa confirmation doivent être identiques. */
export function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const value = group.get('newPassword')?.value;
  const confirmation = group.get('confirmation')?.value;
  return value && confirmation && value !== confirmation ? { mismatch: true } : null;
}

/**
 * Section « Compte » des Paramètres : nom affiché, adresse email et mot de
 * passe. Trois formulaires indépendants, chacun avec son propre état.
 *
 * Changer l'email ou le mot de passe exige le mot de passe actuel : le
 * serveur le vérifie (403 s'il est faux), un token volé ne suffit donc pas.
 */
@Component({
  selector: 'app-account-settings',
  imports: [ReactiveFormsModule, DatePipe, FormStatusComponent],
  templateUrl: './account-settings.html',
  styleUrl: './account-settings.css',
})
export class AccountSettingsComponent {
  readonly auth = inject(AuthService);
  readonly minPasswordLength = MIN_PASSWORD_LENGTH;

  readonly nameForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2)] }),
  });
  readonly emailForm = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly passwordForm = new FormGroup(
    {
      currentPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
      newPassword: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.minLength(MIN_PASSWORD_LENGTH)],
      }),
      confirmation: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    },
    { validators: passwordsMatch },
  );

  readonly nameStatus = signal<FormStatus>(FORM_IDLE);
  readonly emailStatus = signal<FormStatus>(FORM_IDLE);
  readonly passwordStatus = signal<FormStatus>(FORM_IDLE);

  constructor() {
    // Le profil peut arriver après l'affichage (chargé au démarrage par
    // AppComponent) : on remplit le champ dès qu'il est connu, sans écraser
    // une saisie en cours.
    effect(() => {
      const user = this.auth.currentUser();
      if (user && this.nameForm.pristine) this.nameForm.setValue({ name: user.name });
    });
  }

  saveName(): void {
    if (this.nameStatus().status === 'saving') return;
    const name = this.nameForm.controls.name.value.trim();
    if (name.length < 2) {
      this.nameForm.markAllAsTouched();
      this.nameStatus.set({ status: 'error', message: 'Le nom doit contenir au moins 2 caractères.' });
      return;
    }

    this.nameStatus.set({ status: 'saving' });
    this.auth.update(name).subscribe({
      next: (user) => {
        console.debug('[AccountSettings] Nom enregistré', user.id);
        this.nameForm.setValue({ name: user.name });
        this.nameForm.markAsPristine();
        this.nameStatus.set({ status: 'success', message: 'Nom enregistré.' });
      },
      error: (error: unknown) => {
        console.error('[AccountSettings] Enregistrement du nom impossible', error);
        void httpErrorMessage(error, 'Enregistrement du nom impossible').then((message) =>
          this.nameStatus.set({ status: 'error', message }),
        );
      },
    });
  }

  saveEmail(): void {
    if (this.emailStatus().status === 'saving') return;
    if (this.emailForm.invalid) {
      this.emailForm.markAllAsTouched();
      this.emailStatus.set({ status: 'error', message: 'Saisissez une adresse email valide et votre mot de passe actuel.' });
      return;
    }

    const { email, password } = this.emailForm.getRawValue();
    this.emailStatus.set({ status: 'saving' });
    this.emailForm.disable();
    this.auth.changeEmail(email.trim(), password).subscribe({
      next: ({ user }) => {
        console.debug('[AccountSettings] Email modifié', user.id);
        this.emailForm.enable();
        this.emailForm.reset();
        this.emailStatus.set({ status: 'success', message: `Adresse email modifiée : ${user.email}.` });
      },
      error: (error: unknown) => {
        console.error('[AccountSettings] Modification de l’email impossible', error);
        this.emailForm.enable();
        this.emailForm.controls.password.reset();
        void httpErrorMessage(error, 'Modification de l’email impossible').then((message) =>
          this.emailStatus.set({ status: 'error', message }),
        );
      },
    });
  }

  savePassword(): void {
    if (this.passwordStatus().status === 'saving') return;
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      const message = this.passwordForm.hasError('mismatch')
        ? 'Les deux nouveaux mots de passe ne correspondent pas.'
        : `Remplissez les trois champs ; le nouveau mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`;
      this.passwordStatus.set({ status: 'error', message });
      return;
    }

    const { currentPassword, newPassword } = this.passwordForm.getRawValue();
    this.passwordStatus.set({ status: 'saving' });
    this.passwordForm.disable();
    this.auth.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        console.debug('[AccountSettings] Mot de passe modifié');
        this.passwordForm.enable();
        this.passwordForm.reset();
        this.passwordStatus.set({ status: 'success', message: 'Mot de passe modifié.' });
      },
      error: (error: unknown) => {
        console.error('[AccountSettings] Modification du mot de passe impossible', error);
        this.passwordForm.enable();
        this.passwordForm.controls.currentPassword.reset();
        void httpErrorMessage(error, 'Modification du mot de passe impossible').then((message) =>
          this.passwordStatus.set({ status: 'error', message }),
        );
      },
    });
  }
}
