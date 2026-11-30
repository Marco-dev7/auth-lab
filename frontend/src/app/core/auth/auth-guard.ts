import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const status = authService.authStatus();

  if (status === 'authenticated') {
    return true;
  }

  if (status === 'anonymous') {
    return router.createUrlTree(['/login']);
  }

  return authService.restoreSession().pipe(
    map((restored) => {
      if(restored) {
        return true;
      }
      return router.createUrlTree(['/login']);
    })
  );
};
