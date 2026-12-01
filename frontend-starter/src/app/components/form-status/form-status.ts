import { Component, input } from '@angular/core';
import { FormStatus } from '../../shared/models/form-status.model';

/**
 * Message de résultat d'un formulaire : succès (annoncé poliment) ou erreur
 * (annoncée immédiatement aux lecteurs d'écran). Composant de présentation pur.
 */
@Component({
  selector: 'app-form-status',
  template: `
    <div aria-live="polite">
      @let current = status();
      @if (current.status === 'success') {
        <p class="message message--success" role="status">{{ current.message }}</p>
      } @else if (current.status === 'error') {
        <p class="message message--error" role="alert">{{ current.message }}</p>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .message { margin: 0.6rem 0 0; padding: 0.65rem 0.8rem; border-radius: 8px; font-size: 0.9rem; }
    .message--error { color: var(--gpc-danger-text); background: var(--gpc-danger-soft); border: 1px solid var(--gpc-danger-border); }
    .message--success { color: var(--gpc-success-text); background: var(--gpc-success-soft); border: 1px solid var(--gpc-success-border); }
  `,
})
export class FormStatusComponent {
  readonly status = input.required<FormStatus>();
}
