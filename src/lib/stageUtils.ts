import { getSupabaseInstance } from './supabase';
import type { Service } from '../types';

export interface StageInputSource {
  stage: string;
  weight: number;
  unit: 'lb' | 'g';
}

export const gramsToLbs = (grams: number) => grams / 454;
export const lbsToGrams = (lbs: number) => lbs * 454;

export const formatTimestamp = (timestamp: string | null): string => {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
};

export const formatDualWeight = (weight: number, primaryUnit: string) => {
  const primary = `${weight.toFixed(2)} ${primaryUnit}`;
  const secondary = primaryUnit === 'lb'
    ? `${lbsToGrams(weight).toFixed(2)} g`
    : `${gramsToLbs(weight).toFixed(2)} lbs`;
  return { primary, secondary };
};

async function getCOCUnit(cocId: string): Promise<'lb' | 'g'> {
  const supabase = getSupabaseInstance();
  const { data, error } = await supabase
    .from('cocs')
    .select('manifest_weight_unit')
    .eq('id', cocId)
    .single();

  if (error) throw error;
  return (data?.manifest_weight_unit || 'g') as 'lb' | 'g';
}

export async function getIntakeWeight(cocId: string): Promise<number> {
  const supabase = getSupabaseInstance();
  const { data, error } = await supabase
    .from('intake_weights')
    .select('actual_weight')
    .eq('coc_id', cocId);

  if (error) throw error;
  return data?.reduce((sum, item) => sum + item.actual_weight, 0) || 0;
}

export async function getDryingOutWeight(cocId: string): Promise<number> {
  const supabase = getSupabaseInstance();
  const { data, error } = await supabase
    .from('drying_out_totes')
    .select('weight')
    .eq('coc_id', cocId);

  if (error) throw error;
  return data?.reduce((sum, item) => sum + item.weight, 0) || 0;
}

export async function getBuckingBudWeight(cocId: string): Promise<number> {
  const supabase = getSupabaseInstance();
  const { data, error } = await supabase
    .from('bucking_totes')
    .select('bud_weight')
    .eq('coc_id', cocId);

  if (error) throw error;
  return data?.reduce((sum, item) => sum + item.bud_weight, 0) || 0;
}

export async function getMachineTrimBudWeight(cocId: string): Promise<number> {
  const supabase = getSupabaseInstance();
  const { data, error } = await supabase
    .from('machine_trim_totes')
    .select('bud_weight')
    .eq('coc_id', cocId);

  if (error) throw error;
  return data?.reduce((sum, item) => sum + item.bud_weight, 0) || 0;
}

export async function getHandTrimBudWeight(cocId: string): Promise<number> {
  const supabase = getSupabaseInstance();
  const { data, error } = await supabase
    .from('trimming_totes')
    .select('bigs_weight, smalls_weight')
    .eq('coc_id', cocId);

  if (error) throw error;
  return data?.reduce((sum, item) => sum + item.bigs_weight + item.smalls_weight, 0) || 0;
}

export async function getMachineTrimOutBudWeight(cocId: string): Promise<number> {
  const supabase = getSupabaseInstance();
  const { data, error } = await supabase
    .from('machine_trim_out_totes')
    .select('bud_weight')
    .eq('coc_id', cocId);

  if (error) throw error;
  return data?.reduce((sum, item) => sum + item.bud_weight, 0) || 0;
}

export async function getHandTrimOutBudWeight(cocId: string): Promise<number> {
  const supabase = getSupabaseInstance();
  const { data, error } = await supabase
    .from('trimming_out_totes')
    .select('bigs_weight, smalls_weight')
    .eq('coc_id', cocId);

  if (error) throw error;
  return data?.reduce((sum, item) => sum + item.bigs_weight + item.smalls_weight, 0) || 0;
}

export async function getBuckingInputWeight(cocId: string, services: Service[]): Promise<StageInputSource> {
  const unit = await getCOCUnit(cocId);

  if (services.includes('drying')) {
    const weight = await getDryingOutWeight(cocId);
    return { stage: 'Drying Out', weight, unit };
  }

  const weight = await getIntakeWeight(cocId);
  return { stage: 'Intake', weight, unit };
}

export async function getMachineTrimInputWeight(cocId: string, services: Service[]): Promise<StageInputSource> {
  const unit = await getCOCUnit(cocId);

  if (services.includes('bucking')) {
    const weight = await getBuckingBudWeight(cocId);
    return { stage: 'Bucking', weight, unit };
  }

  if (services.includes('drying')) {
    const weight = await getDryingOutWeight(cocId);
    return { stage: 'Drying Out', weight, unit };
  }

  const weight = await getIntakeWeight(cocId);
  return { stage: 'Intake', weight, unit };
}

export async function getHandTrimInputWeight(cocId: string, services: Service[]): Promise<StageInputSource> {
  const unit = await getCOCUnit(cocId);

  if (services.includes('machine_trim')) {
    const weight = await getMachineTrimOutBudWeight(cocId);
    return { stage: 'Machine Trim Out', weight, unit };
  }

  if (services.includes('bucking')) {
    const weight = await getBuckingBudWeight(cocId);
    return { stage: 'Bucking', weight, unit };
  }

  if (services.includes('drying')) {
    const weight = await getDryingOutWeight(cocId);
    return { stage: 'Drying Out', weight, unit };
  }

  const weight = await getIntakeWeight(cocId);
  return { stage: 'Intake', weight, unit };
}

export async function getBaggingInputWeight(cocId: string, services: Service[]): Promise<StageInputSource> {
  const unit = await getCOCUnit(cocId);

  if (services.includes('hand_trim')) {
    const weight = await getHandTrimOutBudWeight(cocId);
    return { stage: 'Hand Trimming Out', weight, unit };
  }

  if (services.includes('machine_trim')) {
    const weight = await getMachineTrimOutBudWeight(cocId);
    return { stage: 'Machine Trim Out', weight, unit };
  }

  if (services.includes('bucking')) {
    const weight = await getBuckingBudWeight(cocId);
    return { stage: 'Bucking', weight, unit };
  }

  if (services.includes('drying')) {
    const weight = await getDryingOutWeight(cocId);
    return { stage: 'Drying Out', weight, unit };
  }

  const weight = await getIntakeWeight(cocId);
  return { stage: 'Intake', weight, unit };
}
