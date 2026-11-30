import { RouterLink } from '@angular/router';
import { Component, signal, inject } from '@angular/core';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import {
  form,
  FormField,
  required,
  email,
  minLength,
  validate,
  validateHttp,
} from '@angular/forms/signals';

@Component({
  imports: [FormField, RouterLink],
  selector: 'app-register',
  styleUrl: './register.css',
  templateUrl: './register.html',
})
export class Register {

  private readonly authService = inject(AuthService);

  readonly registerModel = signal({
    email: '',
    password: '',
    confirmPassword: '',
  });

  readonly isLoading = signal(false);
  
  readonly errorMessage = signal<string | null>(null);

  readonly successMessage = signal<string | null>(null);


  readonly registerForm = form(this.registerModel, (fields) => {

    required(fields.email, {
      message: 'L’ email è obbligatoria', 
    });

    email(fields.email, {
      message: 'Inserisci un indirizzo email valido',
    });

    validateHttp(fields.email, {
      debounce: 500,

      request: ({ value }) => {
        const email = value();

        return `/auth/email-available?email=${encodeURIComponent(email)}`;
      },

      onSuccess: (response: {available: boolean}) => {
        if (!response.available) {
          return {
            kind: 'emailTaken',
            message: 'Email già utilizzata',
          };
        }
        return null;
      },

      onError: () => {
        return {
          kind: 'ServerError',
          message: 'Impossibile verificare la disponibilità dell’email',
        };
      },
     
    });

    required(fields.password, {
      message: 'La password è obbligatoria', 
    });

    minLength(fields.password, 8, {
      message: 'La password deve contenere almeno 8 caratteri',
    });

    required(fields.confirmPassword, {
      message: 'Conferma la password',
    });

    validate(fields.confirmPassword, ({ value, valueOf }) => {
      const confirmPassword = value();
      const password = valueOf(fields.password);

      if (confirmPassword !== password) {
        return {
          kind: 'passwordMismatch',
          message: 'Le password non coincidono',
        };
      }

      return null;

    });
  });

  onSubmit(event: Event): void {
    event.preventDefault();

    if (this.registerForm().invalid() ||
        this.registerForm().pending() ||
        this.isLoading()
      ) {
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const { email, password } = this.registerModel();

    this.authService.register({ email, password })
      .pipe(
        finalize(() => {
          this.isLoading.set(false);
        })
      )
      .subscribe({
        next: () => {
          this.successMessage.set('Registrazione completata con successo!');
        },
        error: (error) => {
          if (error.status === 409) {
            this.errorMessage.set('Email già registrata');
          } else {
            this.errorMessage.set(
              'Impossibile completare la registrazione'
            );
          }
        },
      });

  }

}
