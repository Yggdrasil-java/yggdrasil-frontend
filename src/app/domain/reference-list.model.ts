export interface ReferenceList {
  name: string;
  description: string | null;
  mandatorId: string | null;
  caseInsensitive: boolean;
  entries: string[];
}
