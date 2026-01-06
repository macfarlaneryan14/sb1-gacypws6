import { getSupabaseInstance } from './supabase';

interface VarianceCheckParams {
  cocId: string;
  currentStage: string;
  previousWeight: number;
  currentWeight: number;
  weightUnit: 'lb' | 'g';
}

export async function checkAndAlertVariance(params: VarianceCheckParams): Promise<void> {
  const supabase = getSupabaseInstance();
  const { cocId, currentStage, previousWeight, currentWeight, weightUnit } = params;

  if (previousWeight === 0) {
    return;
  }

  if (currentStage === 'drying_out') {
    return;
  }

  const variance = currentWeight - previousWeight;
  const variancePercentage = Math.abs((variance / previousWeight) * 100);
  const weightIncreased = currentWeight > previousWeight;

  if (variancePercentage <= 3 && !weightIncreased) {
    return;
  }

  try {
    const { data: cocData, error: cocError } = await supabase
      .from('cocs')
      .select('strain_name, manifest_id')
      .eq('id', cocId)
      .single();

    if (cocError) throw cocError;

    const { data: manifestData, error: manifestError } = await supabase
      .from('manifests')
      .select('work_order_id')
      .eq('id', cocData.manifest_id)
      .single();

    if (manifestError) throw manifestError;

    const { data: workOrderData, error: woError } = await supabase
      .from('work_orders')
      .select('name')
      .eq('id', manifestData.work_order_id)
      .single();

    if (woError) throw woError;

    const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/variance-alert`;

    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
      console.error('No active session for variance alert');
      return;
    }

    const headers = {
      'Authorization': `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    };

    const payload = {
      workOrderName: workOrderData.name,
      strainName: cocData.strain_name,
      stage: formatStageName(currentStage),
      variancePercentage,
      previousWeight,
      currentWeight,
      weightUnit: weightUnit === 'lb' ? 'lbs' : 'g',
    };

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Failed to send variance alert:', errorText);
    } else {
      console.log('Variance alert sent successfully');
    }
  } catch (error) {
    console.error('Error sending variance alert:', error);
  }
}

function formatStageName(stage: string): string {
  const stageNames: Record<string, string> = {
    'intake': 'Intake',
    'drying': 'Drying',
    'drying_out': 'Drying Out',
    'bucking': 'Bucking',
    'machine_trim': 'Machine Trim',
    'trimming': 'Hand Trimming',
    'trimming_out': 'Hand Trimming Out',
    'machine_trim_out': 'Machine Trim Out',
    'bagging_in': 'Bagging In',
    'bagging': 'Bagging',
    'final_audit': 'Final Audit',
  };
  return stageNames[stage] || stage;
}
