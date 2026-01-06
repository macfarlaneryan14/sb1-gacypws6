import { useEnvironment } from './EnvironmentContext';
import { SupabaseClient } from '@supabase/supabase-js';

let _supabaseInstance: SupabaseClient | null = null;

export function setSupabaseInstance(client: SupabaseClient) {
  _supabaseInstance = client;
}

export function getSupabaseInstance(): SupabaseClient {
  if (!_supabaseInstance) {
    throw new Error('Supabase instance not initialized. Make sure EnvironmentProvider is mounted.');
  }
  return _supabaseInstance;
}

export function useSupabase() {
  const { supabase } = useEnvironment();
  return supabase;
}

export type Database = {
  public: {
    Tables: {
      manifests: {
        Row: {
          id: string;
          manifest_number: string;
          received_date: string;
          total_weight: number;
          notes: string;
          work_order_id: string | null;
          sales_order_id: string | null;
          pdf_file_path: string | null;
          pdf_uploaded_at: string | null;
          originating_entity: string | null;
          originating_license: string | null;
          parsed_data: any;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          manifest_number: string;
          received_date?: string;
          total_weight: number;
          notes?: string;
          work_order_id?: string | null;
          sales_order_id?: string | null;
          pdf_file_path?: string | null;
          pdf_uploaded_at?: string | null;
          originating_entity?: string | null;
          originating_license?: string | null;
          parsed_data?: any;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          manifest_number?: string;
          received_date?: string;
          total_weight?: number;
          notes?: string;
          work_order_id?: string | null;
          sales_order_id?: string | null;
          pdf_file_path?: string | null;
          pdf_uploaded_at?: string | null;
          originating_entity?: string | null;
          originating_license?: string | null;
          parsed_data?: any;
          created_at?: string;
          updated_at?: string;
        };
      };
      cocs: {
        Row: {
          id: string;
          manifest_id: string;
          strain_name: string;
          manifest_weight: number;
          manifest_weight_unit: string;
          package_tag: string | null;
          label_code: string | null;
          current_stage: string;
          track: string;
          services: any;
          completed: boolean;
          priority: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          manifest_id: string;
          strain_name: string;
          manifest_weight: number;
          manifest_weight_unit?: string;
          package_tag?: string | null;
          label_code?: string | null;
          current_stage?: string;
          track?: string;
          services?: any;
          completed?: boolean;
          priority?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          manifest_id?: string;
          strain_name?: string;
          manifest_weight?: number;
          manifest_weight_unit?: string;
          package_tag?: string | null;
          label_code?: string | null;
          current_stage?: string;
          track?: string;
          services?: any;
          completed?: boolean;
          priority?: number | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      intake_weights: {
        Row: {
          id: string;
          coc_id: string;
          actual_weight: number;
          variance: number;
          floor_waste: number;
          recorded_by: string;
          recorded_at: string;
          tote_number: number;
        };
        Insert: {
          id?: string;
          coc_id: string;
          actual_weight: number;
          variance: number;
          floor_waste?: number;
          recorded_by: string;
          recorded_at?: string;
          tote_number?: number;
        };
        Update: {
          id?: string;
          coc_id?: string;
          actual_weight?: number;
          variance?: number;
          floor_waste?: number;
          recorded_by?: string;
          recorded_at?: string;
          tote_number?: number;
        };
      };
      bucking_totes: {
        Row: {
          id: string;
          coc_id: string;
          tote_number: number;
          bud_weight: number;
          stem_weight: number;
          floor_waste: number;
          recorded_by: string;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          coc_id: string;
          tote_number: number;
          bud_weight: number;
          stem_weight: number;
          floor_waste?: number;
          recorded_by: string;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          coc_id?: string;
          tote_number?: number;
          bud_weight?: number;
          stem_weight?: number;
          floor_waste?: number;
          recorded_by?: string;
          recorded_at?: string;
        };
      };
      trimming_data: {
        Row: {
          id: string;
          coc_id: string;
          bigs_weight: number;
          smalls_weight: number;
          trim_weight: number;
          waste_weight: number;
          recorded_by: string;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          coc_id: string;
          bigs_weight?: number;
          smalls_weight?: number;
          trim_weight?: number;
          waste_weight?: number;
          recorded_by: string;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          coc_id?: string;
          bigs_weight?: number;
          smalls_weight?: number;
          trim_weight?: number;
          waste_weight?: number;
          recorded_by?: string;
          recorded_at?: string;
        };
      };
      bagging_data: {
        Row: {
          id: string;
          coc_id: string;
          a_grade_weight: number;
          b_grade_weight: number;
          trim_weight: number;
          recorded_by: string;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          coc_id: string;
          a_grade_weight?: number;
          b_grade_weight?: number;
          trim_weight?: number;
          recorded_by: string;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          coc_id?: string;
          a_grade_weight?: number;
          b_grade_weight?: number;
          trim_weight?: number;
          recorded_by?: string;
          recorded_at?: string;
        };
      };
      final_audit: {
        Row: {
          id: string;
          coc_id: string;
          stems_weight: number;
          additional_stems_weight: number;
          trim_weight: number;
          waste_weight: number;
          floor_waste: number;
          a_grade_weight: number;
          b_grade_weight: number;
          total_weight: number;
          variance_from_intake: number;
          recorded_by: string;
          recorded_at: string;
          notes: string | null;
        };
        Insert: {
          id?: string;
          coc_id: string;
          stems_weight?: number;
          additional_stems_weight?: number;
          trim_weight?: number;
          waste_weight?: number;
          floor_waste?: number;
          a_grade_weight?: number;
          b_grade_weight?: number;
          total_weight?: number;
          variance_from_intake?: number;
          recorded_by: string;
          recorded_at?: string;
          notes?: string | null;
        };
        Update: {
          id?: string;
          coc_id?: string;
          stems_weight?: number;
          additional_stems_weight?: number;
          trim_weight?: number;
          waste_weight?: number;
          floor_waste?: number;
          a_grade_weight?: number;
          b_grade_weight?: number;
          total_weight?: number;
          variance_from_intake?: number;
          recorded_by?: string;
          recorded_at?: string;
          notes?: string | null;
        };
      };
      drying_out_totes: {
        Row: {
          id: string;
          coc_id: string;
          tote_number: number;
          weight: number;
          floor_waste: number;
          recorded_by: string;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          coc_id: string;
          tote_number: number;
          weight: number;
          floor_waste?: number;
          recorded_by: string;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          coc_id?: string;
          tote_number?: number;
          weight?: number;
          floor_waste?: number;
          recorded_by?: string;
          recorded_at?: string;
        };
      };
      trimming_totes: {
        Row: {
          id: string;
          coc_id: string;
          tote_number: number;
          bigs_weight: number;
          smalls_weight: number;
          trim_weight: number;
          waste_weight: number;
          additional_stems_weight: number;
          floor_waste: number;
          recorded_by: string;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          coc_id: string;
          tote_number: number;
          bigs_weight?: number;
          smalls_weight?: number;
          trim_weight?: number;
          waste_weight?: number;
          additional_stems_weight?: number;
          floor_waste?: number;
          recorded_by: string;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          coc_id?: string;
          tote_number?: number;
          bigs_weight?: number;
          smalls_weight?: number;
          trim_weight?: number;
          waste_weight?: number;
          additional_stems_weight?: number;
          floor_waste?: number;
          recorded_by?: string;
          recorded_at?: string;
        };
      };
      machine_trim_totes: {
        Row: {
          id: string;
          coc_id: string;
          tote_number: number;
          trim_weight: number;
          bud_weight: number;
          floor_waste: number;
          recorded_by: string;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          coc_id: string;
          tote_number: number;
          trim_weight?: number;
          bud_weight?: number;
          floor_waste?: number;
          recorded_by: string;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          coc_id?: string;
          tote_number?: number;
          trim_weight?: number;
          bud_weight?: number;
          floor_waste?: number;
          recorded_by?: string;
          recorded_at?: string;
        };
      };
      machine_trim_out_totes: {
        Row: {
          id: string;
          coc_id: string;
          tote_number: number;
          trim_weight: number;
          bud_weight: number;
          floor_waste: number;
          recorded_by: string;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          coc_id: string;
          tote_number: number;
          trim_weight?: number;
          bud_weight?: number;
          floor_waste?: number;
          recorded_by: string;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          coc_id?: string;
          tote_number?: number;
          trim_weight?: number;
          bud_weight?: number;
          floor_waste?: number;
          recorded_by?: string;
          recorded_at?: string;
        };
      };
      trimming_out_totes: {
        Row: {
          id: string;
          coc_id: string;
          tote_number: number;
          bigs_weight: number;
          smalls_weight: number;
          trim_weight: number;
          waste_weight: number;
          additional_stems_weight: number;
          floor_waste: number;
          recorded_by: string;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          coc_id: string;
          tote_number: number;
          bigs_weight?: number;
          smalls_weight?: number;
          trim_weight?: number;
          waste_weight?: number;
          additional_stems_weight?: number;
          floor_waste?: number;
          recorded_by: string;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          coc_id?: string;
          tote_number?: number;
          bigs_weight?: number;
          smalls_weight?: number;
          trim_weight?: number;
          waste_weight?: number;
          additional_stems_weight?: number;
          floor_waste?: number;
          recorded_by?: string;
          recorded_at?: string;
        };
      };
      bagging_in_totes: {
        Row: {
          id: string;
          coc_id: string;
          tote_number: number;
          bigs_weight: number;
          smalls_weight: number;
          floor_waste: number;
          recorded_by: string;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          coc_id: string;
          tote_number: number;
          bigs_weight?: number;
          smalls_weight?: number;
          floor_waste?: number;
          recorded_by: string;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          coc_id?: string;
          tote_number?: number;
          bigs_weight?: number;
          smalls_weight?: number;
          floor_waste?: number;
          recorded_by?: string;
          recorded_at?: string;
        };
      };
      bagging_totes: {
        Row: {
          id: string;
          coc_id: string;
          tote_number: number;
          a_grade_weight: number;
          b_grade_weight: number;
          trim_weight: number;
          recorded_by: string;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          coc_id: string;
          tote_number: number;
          a_grade_weight?: number;
          b_grade_weight?: number;
          trim_weight?: number;
          recorded_by: string;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          coc_id?: string;
          tote_number?: number;
          a_grade_weight?: number;
          b_grade_weight?: number;
          trim_weight?: number;
          recorded_by?: string;
          recorded_at?: string;
        };
      };
      work_orders: {
        Row: {
          id: string;
          name: string;
          facility: string;
          notes: string;
          sales_order_id: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
          completed: boolean;
          due_date: string | null;
          priority: number | null;
        };
        Insert: {
          id?: string;
          name: string;
          facility?: string;
          notes?: string;
          sales_order_id?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          completed?: boolean;
          due_date?: string | null;
          priority?: number | null;
        };
        Update: {
          id?: string;
          name?: string;
          facility?: string;
          notes?: string;
          sales_order_id?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          completed?: boolean;
          due_date?: string | null;
          priority?: number | null;
        };
      };
      sales_orders: {
        Row: {
          id: string;
          sales_order_number: string;
          client_name: string;
          expected_start_date: string;
          transportation_rate: number | null;
          transportation_rate_type: string | null;
          drying_rate: number | null;
          drying_rate_type: string | null;
          bucking_rate: number | null;
          bucking_rate_type: string | null;
          machine_trim_rate: number | null;
          machine_trim_rate_type: string | null;
          hand_trim_rate: number | null;
          hand_trim_rate_type: string | null;
          bagging_rate: number | null;
          bagging_rate_type: string | null;
          created_by: string;
          created_at: string;
          status: string;
          notes: string | null;
        };
        Insert: {
          id?: string;
          sales_order_number: string;
          client_name: string;
          expected_start_date: string;
          transportation_rate?: number | null;
          transportation_rate_type?: string | null;
          drying_rate?: number | null;
          drying_rate_type?: string | null;
          bucking_rate?: number | null;
          bucking_rate_type?: string | null;
          machine_trim_rate?: number | null;
          machine_trim_rate_type?: string | null;
          hand_trim_rate?: number | null;
          hand_trim_rate_type?: string | null;
          bagging_rate?: number | null;
          bagging_rate_type?: string | null;
          created_by: string;
          created_at?: string;
          status?: string;
          notes?: string | null;
        };
        Update: {
          id?: string;
          sales_order_number?: string;
          client_name?: string;
          expected_start_date?: string;
          transportation_rate?: number | null;
          transportation_rate_type?: string | null;
          drying_rate?: number | null;
          drying_rate_type?: string | null;
          bucking_rate?: number | null;
          bucking_rate_type?: string | null;
          machine_trim_rate?: number | null;
          machine_trim_rate_type?: string | null;
          hand_trim_rate?: number | null;
          hand_trim_rate_type?: string | null;
          bagging_rate?: number | null;
          bagging_rate_type?: string | null;
          created_by?: string;
          created_at?: string;
          status?: string;
          notes?: string | null;
        };
      };
    };
  };
};
