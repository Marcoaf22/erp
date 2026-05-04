export interface Role {
  id: string;
  name: string;
  description?: string;
  permissions: Record<string, any>;
}
