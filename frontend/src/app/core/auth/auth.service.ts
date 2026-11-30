import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { 
    Observable,
    tap,
    finalize,
    shareReplay,
    switchMap,
    catchError,
    of,
    map,
} from 'rxjs';

export type AuthStatus = 'unknown' | 'authenticated' | 'anonymous';

export interface User {
    id: number;
    email: string;
}

export interface RegisterRequest {
    email: string;
    password: string;
}

export interface RegisterResponse {
    message: string;
    userId: number;
}

export interface LoginRequest {
    email: string;
    password: string;
}

export interface LoginResponse {
    message: string;
    userId: number;
    accessToken: string;
}

export interface RefreshResponse {
    message: string;
    accessToken: string;
}

export interface PrivateDataResponse {
    message: string;
    userId: number;
}

export interface AuthSession {
    id: string;
    createdAt: string;
    expiresAt: string;
    current: boolean;
}

@Injectable({
    providedIn: 'root',
})
export class AuthService {
    private readonly http = inject(HttpClient);

    private readonly _authStatus = signal<AuthStatus>('unknown');
    readonly authStatus = this._authStatus.asReadonly();

    private refreshInProgress$: Observable<RefreshResponse> | null = null;

    private readonly _accessToken = signal<string | null>(null);

    readonly accessToken = this._accessToken.asReadonly();    

    private readonly _user = signal<User | null>(null);

    readonly user = this._user.asReadonly();

    readonly isAuthenticated = computed(
        () => this.user() !== null
    );

    register(data: RegisterRequest): Observable<RegisterResponse>{
        return this.http.post<RegisterResponse>(
            '/auth/register',
            data
        );
    }

    login(data: LoginRequest): Observable<LoginResponse>{
        return this.http.post<LoginResponse>(
            '/auth/login',
            data,
            { withCredentials: true }
        ).pipe(
            tap((response) => {
                this._accessToken.set(response.accessToken);
            })
        );
    }

    loadCurrentUser(): Observable<User> {
        return this.http.get<User>(
            '/auth/me'
        ).pipe(
            tap((user) => {
                this._user.set(user);
                this._authStatus.set('authenticated');
            })
        );    
    }

    refresh(): Observable<RefreshResponse> {
        if (this.refreshInProgress$) {
            return this.refreshInProgress$;
        }

        const refreshRequest$ = this.http.post<RefreshResponse>(
            '/auth/refresh',
            {},
            { withCredentials: true }
        ).pipe(
            tap((response) => {
                this._accessToken.set(response.accessToken);
            }),
            finalize(() => {
                this.refreshInProgress$ = null;
            }),
            shareReplay({ bufferSize: 1, refCount: false })
        );

        this.refreshInProgress$ = refreshRequest$;

        return refreshRequest$;
    }

    restoreSession(): Observable<boolean> {
        return this.refresh().pipe(
            switchMap(() => this.loadCurrentUser()),
            map(() => true),
            catchError(() => {
                this.clearAuthState();
                return of (false);
            })
        );
    }

    logout(): Observable<{ message: string} > {
        return this.http.post<{ message: string }>(
            '/auth/logout',
            {},
            { withCredentials: true }
        ).pipe(
            finalize(() => {
                this.clearAuthState();
            })
        );
    }

    clearAuthState() : void {
        this._accessToken.set(null);
        this._user.set(null);
        this._authStatus.set('anonymous');
    }

    getPrivateData(): Observable<PrivateDataResponse> {
        return this.http.get<PrivateDataResponse>(
            '/private-data'
        );
    }

    getSessions(): Observable<AuthSession[]> {
        return this.http.get<AuthSession[]>(
            '/auth/sessions'
        );
    }

    revokeSession(sessionId: string): Observable<{ message: string }> {
        return this.http.delete<{ message: string }>(
            `/auth/sessions/${encodeURIComponent(sessionId)}`,
            { withCredentials: true }
        );
    }

    logoutAll(): Observable<{
        message: string;
        revokedSessions: number;
    }> {
        return this.http.delete<{
            message: string;
            revokedSessions: number;
        }> (
            '/auth/sessions',
            { withCredentials: true }
        );
    }

}