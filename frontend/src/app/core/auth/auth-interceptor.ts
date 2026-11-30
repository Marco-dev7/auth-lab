import { inject } from '@angular/core';
import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { AuthService } from './auth.service';
import { catchError, switchMap, throwError } from 'rxjs';
import { Router } from '@angular/router';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const token = authService.accessToken();

  const isApiRequest =
  req.url.startsWith('/auth/') ||
  req.url === '/private-data' ||
  req.url.startsWith('/private-data?');

  const isAuthEndpoint = [
    '/auth/login',
    '/auth/register',
    '/auth/refresh',
    '/auth/logout',
    '/auth/email-available',
  ].some(path => req.url.split('?')[0] === path);

  if (!token || !isApiRequest || isAuthEndpoint) {
    return next(req);
  }

  const authReq = req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`,
    },
  });

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status !== 401) {
        return throwError(() => error);
      }

      const currentToken = authService.accessToken();

      if (currentToken && currentToken !== token) {
        const retryReq = authReq.clone({
          setHeaders: {
            Authorization: `Bearer ${currentToken}`,
          },
        });

        return next (retryReq);
      }
      
      return authService.refresh().pipe(
        catchError((refreshError) => {
          authService.clearAuthState();

          void router.navigate(['/login']);

          return throwError(() => refreshError);
        }),
        switchMap((response) => {
          const retryReq = authReq.clone({
            setHeaders: {
              Authorization: `Bearer ${response.accessToken}`,
            },
          });
          
          return next(retryReq);
        }),
      );
    })
  );
};
