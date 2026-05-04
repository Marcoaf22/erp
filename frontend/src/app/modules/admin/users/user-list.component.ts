import { Component, ChangeDetectionStrategy, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TagModule } from 'primeng/tag';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { PaginatedResponse, User } from '../../../core/models/user.model';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [CommonModule, RouterLink, TableModule, ButtonModule, InputTextModule, TagModule],
  template: `
    <div class="page-container">
      <header class="page-header">
        <h1>Users</h1>
        <p-button
          label="New User"
          icon="pi pi-plus"
          routerLink="/admin/users/new"
        />
      </header>

      <div class="page-content">
        <p-table
          [value]="users()"
          [paginator]="true"
          [rows]="10"
          [totalRecords]="totalRecords()"
          [loading]="loading()"
          [lazy]="true"
          (onPage)="onPage($event)"
          [tableStyle]="{ 'min-width': '50rem' }"
        >
          <ng-template #header>
            <tr>
              <th>Email</th>
              <th>Name</th>
              <th>Role</th>
              <th>Status</th>
              <th style="width: 120px">Actions</th>
            </tr>
          </ng-template>
          <ng-template #body let-user>
            <tr>
              <td>{{ user.email }}</td>
              <td>{{ user.name || '-' }}</td>
              <td>{{ user.role.name }}</td>
              <td>
                <p-tag
                  [value]="user.isActive ? 'Active' : 'Inactive'"
                  [severity]="user.isActive ? 'success' : 'danger'"
                />
              </td>
              <td>
                <p-button
                  icon="pi pi-pencil"
                  [text]="true"
                  [rounded]="true"
                  (click)="edit(user.id)"
                />
                <p-button
                  icon="pi pi-trash"
                  [text]="true"
                  [rounded]="true"
                  severity="danger"
                  (click)="delete(user.id)"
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
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserListComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  users = signal<User[]>([]);
  totalRecords = signal(0);
  loading = signal(false);
  private currentPage = 1;

  async ngOnInit() {
    await this.loadUsers();
  }

  async loadUsers(page = 1) {
    this.loading.set(true);
    try {
      const response = await this.api.get<PaginatedResponse<User>>(`/users?page=${page}&limit=10`);
      this.users.set(response.data);
      this.totalRecords.set(response.meta.total);
      this.currentPage = page;
    } finally {
      this.loading.set(false);
    }
  }

  onPage(event: any) {
    this.loadUsers(event.page + 1);
  }

  edit(id: string) {
    this.router.navigate(['/admin/users', id]);
  }

  async delete(id: string) {
    if (confirm('Are you sure you want to delete this user?')) {
      await this.api.delete(`/users/${id}`);
      await this.loadUsers(this.currentPage);
    }
  }
}
