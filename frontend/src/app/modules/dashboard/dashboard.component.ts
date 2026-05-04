import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { AuthService } from '../../core/services/auth.service';
import { TenantService } from '../../core/services/tenant.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, ButtonModule],
  template: `
    <div class="dashboard-container">
      <header class="dashboard-header">
        <div class="header-content">
          <h1>{{ tenantService.currentTenant()?.name || 'ERP' }}</h1>
          <span class="user-info">{{ auth.user()?.email }}</span>
        </div>
        <p-button
          label="Logout"
          icon="pi pi-sign-out"
          [text]="true"
          (click)="logout()"
        />
      </header>

      <div class="dashboard-grid">
        <a class="nav-card" routerLink="/admin/users">
          <i class="pi pi-users"></i>
          <h3>Users</h3>
          <p>Manage user accounts and permissions</p>
        </a>

        <a class="nav-card" routerLink="/admin/roles">
          <i class="pi pi-shield"></i>
          <h3>Roles</h3>
          <p>Configure roles and permissions</p>
        </a>

        <a class="nav-card" routerLink="/inventory">
          <i class="pi pi-box"></i>
          <h3>Inventory</h3>
          <p>Products, warehouses and stock</p>
        </a>

        <a class="nav-card" routerLink="/sales">
          <i class="pi pi-shopping-cart"></i>
          <h3>Sales</h3>
          <p>Invoices, customers and quotations</p>
        </a>

        <a class="nav-card" routerLink="/accounting">
          <i class="pi pi-calculator"></i>
          <h3>Accounting</h3>
          <p>Accounts, entries and reports</p>
        </a>

        <a class="nav-card" routerLink="/cash-bank">
          <i class="pi pi-wallet"></i>
          <h3>Cash & Bank</h3>
          <p>Cash boxes and bank accounts</p>
        </a>
      </div>
    </div>
  `,
  styles: [`
    .dashboard-container {
      min-height: 100vh;
      background: #f5f5f5;
    }

    .dashboard-header {
      background: white;
      padding: 1rem 2rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    }

    .header-content h1 {
      margin: 0;
      font-size: 1.5rem;
      color: #333;
    }

    .user-info {
      font-size: 0.875rem;
      color: #666;
    }

    .dashboard-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 1.5rem;
      padding: 2rem;
      max-width: 1400px;
      margin: 0 auto;
    }

    .nav-card {
      background: white;
      padding: 2rem;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
      text-decoration: none;
      transition: transform 0.2s, box-shadow 0.2s;
      cursor: pointer;
    }

    .nav-card:hover {
      transform: translateY(-4px);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
    }

    .nav-card i {
      font-size: 3rem;
      color: #667eea;
      margin-bottom: 1rem;
    }

    .nav-card h3 {
      margin: 0 0 0.5rem;
      color: #333;
      font-size: 1.25rem;
    }

    .nav-card p {
      margin: 0;
      color: #666;
      font-size: 0.875rem;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent {
  readonly auth = inject(AuthService);
  readonly tenantService = inject(TenantService);

  logout() {
    this.auth.logout();
  }
}
