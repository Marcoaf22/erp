export interface User {
  id: string;
  email: string;
  name?: string;
  role: { id: string; name: string };
  tenant: { id: string; name: string };
  isActive: boolean;
}

export interface LoginResponse {
  accessToken: string;
  user: User;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
