export interface Mandator {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  dualControlEnabled?: boolean;
}
