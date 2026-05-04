import { Component, ChangeDetectionStrategy, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { ApiService } from '../../../core/services/api.service';

@Component({
  selector: 'app-role-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    ButtonModule,
    TextareaModule,
  ],
  template: `
    <div class="page-container">
      <header class="page-header">
        <h1>{{ isEdit() ? 'Edit Role' : 'New Role' }}</h1>
      </header>

      <form [formGroup]="form" (ngSubmit)="onSubmit()" class="form">
        <div class="field">
          <label for="name">Name</label>
          <input
            pInputText
            id="name"
            formControlName="name"
            placeholder="Role name"
          />
          @if (form.controls['name'].invalid && form.controls['name'].touched) {
            <small class="error">Name is required</small>
          }
        </div>

        <div class="field">
          <label for="description">Description</label>
          <textarea
            class="text-area"
            pTextarea
            id="description"
            formControlName="description"
            placeholder="Optional description"
            rows="3"
          ></textarea>
        </div>

        <div class="field">
          <label for="permissions">Permissions (JSON)</label>
          <textarea
            class="text-area mono"
            pTextarea
            id="permissions"
            formControlName="permissions"
            placeholder='{"users": ["read", "write"], "roles": ["read"]}'
            rows="6"
          ></textarea>
          @if (form.controls['permissions'].invalid && form.controls['permissions'].touched) {
            <small class="error">Valid JSON is required</small>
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

    .field input,
    .field textarea {
      width: 100%;
      padding: 0.5rem;
      border: 1px solid #ddd;
      border-radius: 4px;
      font-size: 0.875rem;
    }

    .field textarea.mono {
      font-family: monospace;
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
export class RoleFormComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  saving = signal(false);
  isEdit = signal(false);
  roleId: string | null = null;

  form = new FormGroup({
    name: new FormControl('', [Validators.required]),
    description: new FormControl(''),
    permissions: new FormControl('{}', [Validators.required]),
  });

  async ngOnInit() {
    this.roleId = this.route.snapshot.paramMap.get('id');
    if (this.roleId) {
      this.isEdit.set(true);
      const role = await this.api.get<any>(`/roles/${this.roleId}`);
      this.form.patchValue({
        name: role.name,
        description: role.description || '',
        permissions: JSON.stringify(role.permissions || {}, null, 2),
      });
    }
  }

  async onSubmit() {
    if (this.form.invalid) return;

    this.saving.set(true);
    try {
      let permissions: Record<string, any> = {};
      try {
        permissions = JSON.parse(this.form.value.permissions || '{}');
      } catch {
        // Invalid JSON, use empty
      }

      const dto = {
        name: this.form.value.name,
        description: this.form.value.description,
        permissions,
      };

      if (this.isEdit()) {
        await this.api.put(`/roles/${this.roleId}`, dto);
      } else {
        await this.api.post('/roles', dto);
      }
      this.router.navigate(['/admin/roles']);
    } catch (error) {
      console.error('Failed to save role:', error);
    } finally {
      this.saving.set(false);
    }
  }

  cancel() {
    this.router.navigate(['/admin/roles']);
  }
}
