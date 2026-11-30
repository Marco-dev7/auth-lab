import { Component, inject, OnInit, signal } from '@angular/core';
import {
  AuthService,
  AuthSession,
} from '../../../core/auth/auth.service';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';

@Component({
  imports: [DatePipe, RouterLink],
  selector: 'app-sessions',
  styleUrl: './sessions.css',
  templateUrl: './sessions.html',
})
export class Sessions implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly sessions = signal<AuthSession[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly revokingSessionId = signal<string | null>(null);
  readonly revokeMessage = signal<string | null>(null);
  readonly isLoggingOutAll = signal(false);

  ngOnInit(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.authService.getSessions().subscribe({
      next: (sessions) => {
        this.sessions.set(sessions);
        this.isLoading.set(false);
      },
      error: (error) => {
        this.errorMessage.set(
          'Impossibile recuperare le sessioni attive.'
        );
        this.isLoading.set(false);

        console.error(
          'Errore nel recupero delle sessioni:',
          error.status
        );
      }, 
    });
  }

  onRevokeSession(sessionId: string): void {
    if (this.revokingSessionId() !== null || this.isLoggingOutAll()) {
      return;
    }

    this.revokingSessionId.set(sessionId);
    this.revokeMessage.set(null);
    this.errorMessage.set(null);

    this.authService.revokeSession(sessionId).subscribe({
      next: () => {
        const revokedCurrentSession = this.sessions().some(
          (session) => session.id === sessionId && session.current
        );

        if (revokedCurrentSession) {
          this.authService.clearAuthState();
          void this.router.navigate(['/login']);
          return;
        }

        this.sessions.update((sessions) => 
          sessions.filter((session) => session.id != sessionId)
        );

        this.revokeMessage.set('Sessione revocata correttamente');
        this.revokingSessionId.set(null);
      },
      error: (error) => {
        this.errorMessage.set(
          'Impossibile revocare la sessione.'
        );

        this.revokingSessionId.set(null);

        console.error(
          'Errore durante la revoca:',
          error.status
        );
      },
    });
  }

  onLogoutAll(): void {
    if (this.isLoggingOutAll() || this.revokingSessionId() !== null) {
      return;
    }

    this.isLoggingOutAll.set(true);
    this.errorMessage.set(null);

    this.authService.logoutAll().subscribe({
      next: (response) => {
        this.authService.clearAuthState();
        void this.router.navigate(['/login']);
      },
      error: (error) => {
        this.errorMessage.set(
          'Impossibile completare il logout da tutti i dispositivi.'
        );

        this.isLoggingOutAll.set(false);

        console.error(
          'Errore durante il logout globale:',
          error.status
        );
      },
    });
  }
}
