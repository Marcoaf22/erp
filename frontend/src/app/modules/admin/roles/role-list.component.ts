import { Component, ChangeDetectionStrategy, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { ApiService } from '../../../core/services/api.service';
import { Role } from '../../../core/models/role.model';

@Component({
  selector: 'app-role-list',
  standalone: true,
  imports: [CommonModule, RouterLink, TableModule, ButtonModule, TagModule],
  template: `
    <div class="page-container">
      <header class="page-header">
        <h1>Roles</h1>
        <p-button
          label="New Role"
          icon="pi pi-plus"
          routerLink="/admin/roles/new"
        />
      </header>

      <div class="page-content">
        <p-table
          [value]="roles()"
          [loading]="loading()"
          [tableStyle]="{ 'min-width': '50rem' }"
        >
          <ng-template #header>
            <tr>
              <th>Name</th>
              <th>Description</th>
              <th>Permissions</th>
              <th style="width: 120px">Actions</th>
            </tr>
          </ng-template>
          <ng-template #body let-role>
            <tr>
              <td>{{ role.name }}</td>
              <td>{{ role.description || '-' }}</td>
              <td>
                <span class="permissions-count">
                  {{ getPermissionsCount(role.permissions) }} permissions
                </span>
              </td>
              <td>
                <p-button
                  icon="pi pi-pencil"
                  [text]="true"
                  [rounded]="true"
                  (click)="edit(role.id)"
                />
                <p-button
                  icon="pi pi-trash"
                  [text]="true"
                  [rounded]="true"
                  severity="danger"
                  (click)="delete(role.id)"
                />
              </td>
            </tr>
          </ng-template>
        </p-table>
      </div>
    </div>
  `,
  styles: [`
    .page-container {
      padding: 1.5rem;
    }

    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1.5rem;
    }

    .page-header h1 {
      margin: 0;
      font-size: 1.75rem;
      color: #333;
    }

    .permissions-count {
      color: #666;
      font-size: 0.875rem;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoleListComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  roles = signal<Role[]>([]);
  loading = signal(false);

  async ngOnInit() {
    await this.loadRoles();
  }

  async loadRoles() {
    this.loading.set(true);
    try {
      const roles = await this.api.get<Role[]>('/roles');
      this.roles.set(roles);
    } finally {
      this.loading.set(false);
    }
  }

  getPermissionsCount(permissions: Record<string, any>): number {
    if (!permissions) return 0;
    return Object.keys(permissions).length;
  }

  edit(id: string) {
    this.router.navigate(['/admin/roles', id]);
  }

  async delete(id: string) {
    if (confirm('Are you sure you want to delete this role?')) {
      await this.api.delete(`/roles/${id}`);
      await this.loadRoles();
    }
  }
}
