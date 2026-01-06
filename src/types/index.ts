export interface WorkOrder {
  id: string;
  name: string;
  facility: 'Lancaster' | 'Salinas';
  notes?: string;
  sales_order_id?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  completed: boolean;
}

export interface Manifest {
  id: string;
  manifest_number: string;
  received_date: string;
  total_weight: number;
  notes: string;
  work_order_id?: string;
  sales_order_id?: string;
  pdf_file_path?: string | null;
  pdf_uploaded_at?: string | null;
  originating_entity?: string | null;
  originating_license?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SalesOrder {
  id: string;
  sales_order_number: string;
  client_name: string;
  expected_start_date: string;
  transportation_rate?: number;
  transportation_rate_type?: 'per_finished_lb' | 'per_wet_lb';
  drying_rate?: number;
  drying_rate_type?: 'per_finished_lb' | 'per_wet_lb';
  bucking_rate?: number;
  bucking_rate_type?: 'per_finished_lb' | 'per_wet_lb';
  machine_trim_rate?: number;
  machine_trim_rate_type?: 'per_finished_lb' | 'per_wet_lb';
  hand_trim_rate?: number;
  hand_trim_rate_type?: 'per_finished_lb' | 'per_wet_lb';
  bagging_rate?: number;
  bagging_rate_type?: 'per_finished_lb' | 'per_wet_lb';
  created_by: string;
  created_at: string;
}

export interface COC {
  id: string;
  manifest_id: string;
  strain_name: string;
  manifest_weight: number;
  manifest_weight_unit?: 'lb' | 'g';
  package_tag?: string;
  label_code?: string;
  current_stage: string;
  track?: Track;
  services: Service[];
  completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface IntakeWeight {
  id: string;
  coc_id: string;
  actual_weight: number;
  variance: number;
  floor_waste?: number;
  recorded_by: string;
  recorded_at: string;
  tote_number: number;
}

export interface DryingOutTote {
  id: string;
  coc_id: string;
  tote_number: number;
  weight: number;
  floor_waste?: number;
  recorded_by: string;
  recorded_at: string;
}

export interface BuckingTote {
  id: string;
  coc_id: string;
  tote_number: number;
  bud_weight: number;
  stem_weight: number;
  floor_waste?: number;
  recorded_by: string;
  recorded_at: string;
}

export interface TrimmingData {
  id: string;
  coc_id: string;
  bigs_weight: number;
  smalls_weight: number;
  trim_weight: number;
  waste_weight: number;
  recorded_by: string;
  recorded_at: string;
}

export interface MachineTrimTote {
  id: string;
  coc_id: string;
  tote_number: number;
  trim_weight: number;
  bud_weight: number;
  floor_waste?: number;
  recorded_by: string;
  recorded_at: string;
}

export interface TrimmingTote {
  id: string;
  coc_id: string;
  tote_number: number;
  bigs_weight: number;
  smalls_weight: number;
  trim_weight: number;
  waste_weight: number;
  additional_stems_weight: number;
  floor_waste?: number;
  recorded_by: string;
  recorded_at: string;
}

export interface BaggingData {
  id: string;
  coc_id: string;
  a_grade_weight: number;
  b_grade_weight: number;
  trim_weight: number;
  recorded_by: string;
  recorded_at: string;
}

export interface BaggingInTote {
  id: string;
  coc_id: string;
  tote_number: number;
  bigs_weight: number;
  smalls_weight: number;
  floor_waste?: number;
  recorded_by: string;
  recorded_at: string;
}

export interface BaggingTote {
  id: string;
  coc_id: string;
  tote_number: number;
  a_grade_weight: number;
  b_grade_weight: number;
  trim_weight: number;
  recorded_by: string;
  recorded_at: string;
}

export interface MachineTrimOutTote {
  id: string;
  coc_id: string;
  tote_number: number;
  trim_weight: number;
  bud_weight: number;
  floor_waste?: number;
  recorded_by: string;
  recorded_at: string;
}

export interface TrimmingOutTote {
  id: string;
  coc_id: string;
  tote_number: number;
  bigs_weight: number;
  smalls_weight: number;
  trim_weight: number;
  waste_weight: number;
  additional_stems_weight: number;
  floor_waste?: number;
  recorded_by: string;
  recorded_at: string;
}

export interface FinalAudit {
  id: string;
  coc_id: string;
  stems_weight: number;
  additional_stems_weight: number;
  trim_weight: number;
  waste_weight: number;
  floor_waste?: number;
  a_grade_weight: number;
  b_grade_weight: number;
  total_weight: number;
  variance_from_intake: number;
  recorded_by: string;
  recorded_at: string;
  notes?: string;
}

export type Stage = 'intake' | 'drying_out' | 'bucking' | 'machine_trim' | 'machine_trim_out' | 'trimming' | 'trimming_out' | 'bagging_in' | 'final_audit' | 'completed';

export type Track = 'drying' | 'bucking' | 'machine_trim' | 'hand_trim';

export type Service = 'intake' | 'drying' | 'drying_out' | 'bucking' | 'machine_trim' | 'hand_trim' | 'bagging' | 'final_audit';

export interface ServiceOption {
  id: Service;
  label: string;
  description: string;
}

export interface StageData {
  intake: IntakeWeight[];
  dryingOut: DryingOutTote[];
  bucking: BuckingTote[];
  machineTrim: MachineTrimTote[];
  machineTrimOut: MachineTrimOutTote[];
  trimming: TrimmingTote[];
  trimmingOut: TrimmingOutTote[];
  baggingIn: BaggingInTote[];
  finalAudit?: FinalAudit;
}
