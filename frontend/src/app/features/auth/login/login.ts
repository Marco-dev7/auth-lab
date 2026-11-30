import { Component, signal, inject } from '@angular/core';
import {
  form,
  FormField,
  required,
  email,
  minLength,
} from '@angular/forms/signals';
import { finalize, switchMap } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { Router, RouterLink } from '@angular/router';

@Component({
  imports: [FormField, RouterLink],
  selector: 'app-login',
  styleUrl: './login.css',
  templateUrl: './login.html',
})
export class Login {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly loginModel = signal({
    email: '',
    password: '',
  });

  readonly isLoading = signal(false);

  readonly errorMessage = signal<string | null>(null);

  readonly loginForm = form(this.loginModel, (fields) => {

    required(fields.email, {
      message: 'L’email è obbligatoria',
    });

    email(fields.email, {
      message: 'Inserisci un indirizzo email valido',
    });

    required(fields.password, {
      message: 'La password è obbligatoria',
    });

    minLength(fields.password, 8, {
      message: 'La password deve contenere almeno 8 caratteri',
    });
  });

  onSubmit(event: Event): void {
    event.preventDefault();

    if (this.loginForm().invalid() || this.isLoading()) {
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);
    
    this.authService.login(this.loginModel())
        .pipe(
            switchMap(() => this.authService.loadCurrentUser()),
            finalize(() => {
                this.isLoading.set(false);
            })
        )
      .subscribe({
        next: (user) => {
          void this.router.navigate(['/dashboard']);
        },
        error: () => {
          this.errorMessage.set('Impossibile completare il login');
        },
      });
  }

}
