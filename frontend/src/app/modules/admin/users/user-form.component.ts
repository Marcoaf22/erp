import { Component, ChangeDetectionStrategy, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { Select } from 'primeng/select';
import { ApiService } from '../../../core/services/api.service';
import { Role } from '../../../core/models/role.model';

@Component({
  selector: 'app-user-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, InputTextModule, ButtonModule, Select],
  template: `
    <div class="page-container">
      <header class="page-header">
        <h1>{{ isEdit() ? 'Edit User' : 'New User' }}</h1>
      </header>

      <form [formGroup]="form" (ngSubmit)="onSubmit()" class="form">
        <div class="field">
          <label for="email">Email</label>
          <input
            pInputText
            id="email"
            type="email"
            formControlName="email"
            placeholder="user@example.com"
          />
          @if (form.controls['email'].invalid && form.controls['email'].touched) {
            <small class="error">Valid email is required</small>
          }
        </div>

        <div class="field">
          <label for="name">Name</label>
          <input pInputText id="name" formControlName="name" placeholder="Full name" />
        </div>

        <div class="field">
          <label for="password">{{ isEdit() ? 'New Password (leave blank)' : 'Password' }}</label>
          <input
            pInputText
            id="password"
            type="password"
            formControlName="password"
            [placeholder]="isEdit() ? 'Leave blank to keep current' : 'Enter password'"
          />
          @if (form.controls['password'].invalid && form.controls['password'].touched) {
            <small class="error">Password must be at least 8 characters</small>
          }
        </div>

        <div class="field">
          <label for="roleId">Role</label>
          <p-select
            id="roleId"
            formControlName="roleId"
            [options]="roles()"
            optionLabel="name"
            optionValue="id"
            placeholder="Select a role"
            [style]="{ width: '100%' }"
          />
          @if (form.controls['roleId'].invalid && form.controls['roleId'].touched) {
            <small class="error">Role is required</small>
          }
        </div>

        <div class="form-actions">
          <p-button
            label="Cancel"
            [text]="true"
            (click)="cancel()"
          />
          <p-button
            type="submit"
            [label]="isEdit() ? 'Update' : 'Create'"
            [loading]="saving()"
            [disabled]="form.invalid || saving()"
          />
        </div>
      </form>
    </div>
  `,
  styles: [`
    .page-container {
      padding: 1.5rem;
      max-width: 600px;
    }

    .page-header {
      margin-bottom: 1.5rem;
    }

    .page-header h1 {
      margin: 0;
      font-size: 1.75rem;
      color: #333;
    }

    .form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      background: white;
      padding: 1.5rem;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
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

    .field small.error {
      color: #dc3545;
      font-size: 0.75rem;
    }

    .form-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
      margin-top: 1rem;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserFormComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  roles = signal<Role[]>([]);
  saving = signal(false);
  isEdit = signal(false);
  userId: string | null = null;

  form = new FormGroup({
    email: new FormControl('', [Validators.required, Validators.email]),
    name: new FormControl(''),
    password: new FormControl('', [Validators.minLength(8)]),
    roleId: new FormControl('', [Validators.required]),
  });

  async ngOnInit() {
    // Load roles
    const roles = await this.api.get<Role[]>('/roles');
    this.roles.set(roles);

    // Check if editing
    this.userId = this.route.snapshot.paramMap.get('id');
    if (this.userId) {
      this.isEdit.set(true);
      const user = await this.api.get<any>(`/users/${this.userId}`);
      this.form.patchValue({
        email: user.email,
        name: user.name,
        roleId: user.role.id,
        password: '',
      });
    }
  }

  async onSubmit() {
    if (this.form.invalid) return;

    this.saving.set(true);
    try {
      const dto = this.form.value as any;
      if (this.isEdit() && !dto.password) {
        delete dto.password;
      }

      if (this.isEdit()) {
        await this.api.put(`/users/${this.userId}`, dto);
      } else {
        await this.api.post('/users', dto);
      }
      this.router.navigate(['/admin/users']);
    } catch (error) {
      console.error('Failed to save user:', error);
    } finally {
      this.saving.set(false);
    }
  }

  cancel() {
    this.router.navigate(['/admin/users']);
  }
}
