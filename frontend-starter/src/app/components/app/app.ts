import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../shared/services/auth.service';
import { PreferencesService } from '../../shared/services/preferences.service';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class AppComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  constructor() {
    // Créé dès le démarrage : le thème choisi s'applique aussi aux pages publiques.
    inject(PreferencesService);

    // Après un rechargement, le token est relu dans localStorage mais le
    // profil (nom affiché dans l'en-tête) n'est qu'en mémoire : on le
    // redemande. Un token expiré donne un 401, géré par unauthorizedInterceptor.
    if (this.auth.token() && !this.auth.currentUser()) {
      this.auth.restoreProfile().subscribe({
        next: (user) => console.debug('[AppComponent] Profil rechargé au démarrage', user.id),
        error: (error: unknown) => console.warn('[AppComponent] Profil non rechargé au démarrage', error),
      });
    }
  }

  logout(): void {
    console.debug('[AppComponent] Déconnexion demandée par l’utilisateur');
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }
}
