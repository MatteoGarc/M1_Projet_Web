/**
 * État d'un formulaire envoyé au serveur (Paramètres du compte).
 * Union discriminée : jamais un succès et une erreur affichés en même temps.
 */
export type FormStatus =
  | { readonly status: 'idle' }
  | { readonly status: 'saving' }
  | { readonly status: 'success'; readonly message: string }
  | { readonly status: 'error'; readonly message: string };

export const FORM_IDLE: FormStatus = { status: 'idle' };
