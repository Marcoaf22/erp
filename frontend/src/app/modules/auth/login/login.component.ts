import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { AuthService } from '../../../core/services/auth.service';
import { TenantService } from '../../../core/services/tenant.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, InputTextModule, ButtonModule, PasswordModule],
  template: `
    <div class="login-container">
      <div class="login-card">
        <h1>ERP Login</h1>
        <form (ngSubmit)="onSubmit()" class="login-form">
          <div class="field">
            <label for="email">Email</label>
            <input
              pInputText
              id="email"
              type="email"
              [(ngModel)]="email"
              name="email"
              required
              placeholder="user@example.com"
            />
          </div>

          <div class="field">
            <label for="password">Password</label>
            <p-password
              id="password"
              [(ngModel)]="password"
              name="password"
              required
              [feedback]="false"
              [toggleMask]="true"
              placeholder="Password"
            />
          </div>

          @if (error()) {
            <div class="error-message">{{ error() }}</div>
          }

          <p-button
            type="submit"
            label="Login"
            [loading]="loading()"
            [disabled]="loading()"
            styleClass="w-full"
          />
        </form>
      </div>
    </div>
  `,
  styles: [
    `
      .login-container {
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      }

      .login-card {
        background: white;
        padding: 2rem;
        border-radius: 8px;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
        width: 100%;
        max-width: 400px;
      }

      h1 {
        margin: 0 0 1.5rem;
        text-align: center;
        color: #333;
      }

      .login-form {
        display: flex;
        flex-direction: column;
        gap: 1rem;
      }

      .field {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }

      .field label {
        font-weight: 500;
        color: #555;
      }

      .field input {
        width: 100%;
      }

      .error-message {
        color: #dc3545;
        font-size: 0.875rem;
        padding: 0.5rem;
        background: #f8d7da;
        border-radius: 4px;
      }

      :host ::ng-deep .w-full {
        width: 100%;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly tenant = inject(TenantService);
  private readonly router = inject(Router);
  private readonly toast = inject(MessageService);

  email = '';
  password = '';
  loading = signal(false);
  error = signal<string | null>(null);

  async onSubmit() {
    if (!this.email || !this.password) {
      this.error.set('Please enter email and password');
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    try {
      await this.auth.login(this.email, this.password);
      this.tenant.setTenant({
        id: this.auth.user()!.tenant.id,
        name: this.auth.user()!.tenant.name,
        subdomain: '',
        isActive: true,
        baseCurrency: 'BOB',
        secondaryCurrency: 'USD',
      });
      this.router.navigate(['/dashboard']);
    } catch (err: any) {
      this.error.set(err?.error?.message || 'Login failed');
      this.toast.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Invalid credentials',
      });
    } finally {
      this.loading.set(false);
    }
  }
}
