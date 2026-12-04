import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { map, tap } from 'rxjs';

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated) {
    return true;
  }

  return authService.checkAuth().pipe(
    tap(isAuth => {
      if (!isAuth) {
        router.navigate(['/login']);
      }
    })
  );
};

export const adminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated && authService.isAdmin) {
    return true;
  }

  return authService.checkAuth().pipe(
    map(isAuth => {
      if (isAuth && authService.isAdmin) {
        return true;
      }
      router.navigate(['/dashboard']);
      return false;
    })
  );
};

export const loginGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  // Always ask the server instead of trusting the cached value. Otherwise an
  // expired session + cached isAuthenticated=true can bounce forever between
  // /login (guard redirects to dashboard) and /dashboard (401 → /login).
  return authService.checkAuth().pipe(
    map(isAuth => {
      if (isAuth) {
        router.navigate(['/dashboard']);
        return false;
      }
      return true;
    })
  );
};
