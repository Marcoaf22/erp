import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { signal, computed } from '@angular/core';
import { inject } from '@angular/core';
import { LoginResponse, User } from '../models/auth.models';

const TOKEN_KEY = 'auth.token';

export class AuthService {
    private http = inject(HttpClient);
    private router = inject(Router);

    token = signal<string | null>(localStorage.getItem(TOKEN_KEY));
    user = signal<User | null>(null);
    isLoading = signal(false);

    isAuthenticated = computed(() => !!this.token());

    login(email: string, password: string): Promise<void> {
        this.isLoading.set(true);
        return new Promise((resolve, reject) => {
            this.http.post<LoginResponse>('/api/auth/login', { email, password }).subscribe({
                next: (res) => {
                    localStorage.setItem(TOKEN_KEY, res.accessToken);
                    this.token.set(res.accessToken);
                    this.user.set(res.user);
                    this.isLoading.set(false);
                    resolve();
                },
                error: (err) => {
                    this.isLoading.set(false);
                    reject(err);
                }
            });
        });
    }

    logout(): void {
        localStorage.removeItem(TOKEN_KEY);
        this.token.set(null);
        this.user.set(null);
        this.router.navigate(['/login']);
    }
}
