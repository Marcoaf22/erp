export interface Tenant {
  id: string;
  name: string;
  subdomain: string;
  isActive: boolean;
  baseCurrency: string;
  secondaryCurrency: string;
}
