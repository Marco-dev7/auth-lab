import { Component, inject, OnInit, signal } from '@angular/core';
import { 
  AuthService,
  PrivateDataResponse,
 } from '../../core/auth/auth.service';
 import { Router, RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly user = this.authService.user;

  readonly privateData = signal<PrivateDataResponse | null>(null);

  readonly isLoading = signal(false);

  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.authService.getPrivateData().subscribe({
      next: (data) => {
        this.privateData.set(data);
        this.isLoading.set(false);
      },
      error: (error) => {
        this.errorMessage.set(
          'Impossibile recuperare i dati riservati.'
        );
        this.isLoading.set(false);
      },
    });
  }

  onLogout(): void {
    this.authService.logout().subscribe({
      next: () => {
        void this.router.navigate(['/login']);
      },
      error: (error) => {
        console.error('Errore durante il logout:', error.status);
        void this.router.navigate(['/login']);
      },
    });
  }
}
