import type { DocGroup, Situation } from '../requirements';

/** One checklist entry plus the files the user attached to it, in order. */
export interface PacketEntry {
  id: string;
  label: string;
  group: DocGroup;
  files: File[];
}

/** Everything the assembler needs. `entries` are already in packet order and
 *  already filtered to those that have at least one file. */
export interface PacketInput {
  situation: Situation;
  entries: PacketEntry[];
}

export const GROUP_LABELS: Record<DocGroup, string> = {
  core: 'Core documents',
  applicant_income: 'Applicant income',
  student: 'Student',
  international: 'International',
  guarantor: 'Guarantor',
};
