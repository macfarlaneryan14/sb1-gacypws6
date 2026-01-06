import { useState, useEffect } from 'react';
import { useSupabase } from '../../lib/supabase';
import { Save, ClipboardCheck, AlertTriangle, Scale, Plus, Trash2, Clock } from 'lucide-react';
import type { COC, FinalAudit } from '../../types';
import WeightInput from '../WeightInput';
import { checkAndAlertVariance } from '../../lib/varianceAlert';
import { formatTimestamp } from '../../lib/stageUtils';

interface FinalAuditStageProps {
  coc: COC;
  finalAuditData: FinalAudit | null;
  comparisonWeight: number;
  comparisonLabel: string;
  onComplete: () => void;
}

interface ToteEntry {
  weight: string;
}

export default function FinalAuditStage({
  coc,
  finalAuditData,
  comparisonWeight,
  comparisonLabel,
  onComplete,
}: FinalAuditStageProps) {
  const supabase = useSupabase();
  const gramsToLbs = (grams: number) => grams / 454;
  const lbsToGrams = (lbs: number) => lbs * 454;

  const [useGrams, setUseGrams] = useState(false);
  const [stemsTotes, setStemsTotes] = useState<ToteEntry[]>([{ weight: '' }]);
  const [totalStemsFromPreviousStages, setTotalStemsFromPreviousStages] = useState(0);
  const [totalMoldFromPreviousStages, setTotalMoldFromPreviousStages] = useState(0);
  const [totalFloorWasteFromPreviousStages, setTotalFloorWasteFromPreviousStages] = useState(0);
  const [totalTrimFromPreviousStages, setTotalTrimFromPreviousStages] = useState(0);
  const [trimTotes, setTrimTotes] = useState<ToteEntry[]>([{ weight: '' }]);
  const [moldTotes, setMoldTotes] = useState<ToteEntry[]>([{ weight: '' }]);
  const [floorWasteTotes, setFloorWasteTotes] = useState<ToteEntry[]>([{ weight: '' }]);
  const [aGradeTotes, setAGradeTotes] = useState<ToteEntry[]>([{ weight: '' }]);
  const [bGradeTotes, setBGradeTotes] = useState<ToteEntry[]>([{ weight: '' }]);

  const [recordedBy, setRecordedBy] = useState(finalAuditData?.recorded_by || '');
  const [notes, setNotes] = useState(finalAuditData?.notes || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedAt, setCompletedAt] = useState<string | null>(finalAuditData?.recorded_at || null);

  useEffect(() => {
    const loadCurrentUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.email && !recordedBy) {
        const username = user.email.split('@')[0];
        setRecordedBy(username);
      }
    };

    const loadPreviousTotals = async () => {
      const { data: buckingTotes } = await supabase
        .from('bucking_totes')
        .select('stem_weight, floor_waste')
        .eq('coc_id', coc.id);

      const { data: dryingOutTotes } = await supabase
        .from('drying_out_totes')
        .select('floor_waste')
        .eq('coc_id', coc.id);

      const { data: trimmingTotes } = await supabase
        .from('trimming_totes')
        .select('additional_stems_weight, waste_weight, trim_weight, floor_waste')
        .eq('coc_id', coc.id);

      const { data: machineTrimTotes } = await supabase
        .from('machine_trim_totes')
        .select('trim_weight, floor_waste')
        .eq('coc_id', coc.id);

      const { data: machineTrimOutTotes } = await supabase
        .from('machine_trim_out_totes')
        .select('floor_waste')
        .eq('coc_id', coc.id);

      const { data: trimmingOutTotes } = await supabase
        .from('trimming_out_totes')
        .select('trim_weight, waste_weight, floor_waste')
        .eq('coc_id', coc.id);

      const { data: baggingInTotes } = await supabase
        .from('bagging_in_totes')
        .select('floor_waste')
        .eq('coc_id', coc.id);

      const buckingStems = buckingTotes?.reduce((sum, t) => sum + t.stem_weight, 0) || 0;
      const trimmingStems = trimmingTotes?.reduce((sum, t) => sum + (t.additional_stems_weight || 0), 0) || 0;
      const trimmingMold = trimmingTotes?.reduce((sum, t) => sum + (t.waste_weight || 0), 0) || 0;
      const trimmingOutMold = trimmingOutTotes?.reduce((sum, t) => sum + (t.waste_weight || 0), 0) || 0;
      const trimmingTrim = trimmingTotes?.reduce((sum, t) => sum + (t.trim_weight || 0), 0) || 0;
      const machineTrim = machineTrimTotes?.reduce((sum, t) => sum + t.trim_weight, 0) || 0;
      const trimmingOutTrim = trimmingOutTotes?.reduce((sum, t) => sum + (t.trim_weight || 0), 0) || 0;

      const dryingFloorWaste = dryingOutTotes?.reduce((sum, t) => sum + (t.floor_waste || 0), 0) || 0;
      const buckingFloorWaste = buckingTotes?.reduce((sum, t) => sum + (t.floor_waste || 0), 0) || 0;
      const machineTrimFloorWaste = machineTrimTotes?.reduce((sum, t) => sum + (t.floor_waste || 0), 0) || 0;
      const machineTrimOutFloorWaste = machineTrimOutTotes?.reduce((sum, t) => sum + (t.floor_waste || 0), 0) || 0;
      const trimmingFloorWaste = trimmingTotes?.reduce((sum, t) => sum + (t.floor_waste || 0), 0) || 0;
      const trimmingOutFloorWaste = trimmingOutTotes?.reduce((sum, t) => sum + (t.floor_waste || 0), 0) || 0;
      const baggingInFloorWaste = baggingInTotes?.reduce((sum, t) => sum + (t.floor_waste || 0), 0) || 0;

      const totalStems = buckingStems + trimmingStems;
      const totalTrim = trimmingTrim + machineTrim + trimmingOutTrim;
      const totalMold = trimmingMold + trimmingOutMold;
      const totalFloorWaste = dryingFloorWaste + buckingFloorWaste + machineTrimFloorWaste + machineTrimOutFloorWaste + trimmingFloorWaste + trimmingOutFloorWaste + baggingInFloorWaste;

      setTotalStemsFromPreviousStages(totalStems);
      setTotalMoldFromPreviousStages(totalMold);
      setTotalFloorWasteFromPreviousStages(totalFloorWaste);
      setTotalTrimFromPreviousStages(totalTrim);
    };

    const init = async () => {
      await loadCurrentUser();
      await loadPreviousTotals();

      if (finalAuditData) {
        const stemWeight = gramsToLbs(finalAuditData.stems_weight).toFixed(2);
        const trimWeight = gramsToLbs(finalAuditData.trim_weight).toFixed(2);
        const moldWeight = gramsToLbs(finalAuditData.waste_weight).toFixed(2);
        const floorWasteWeight = gramsToLbs(finalAuditData.floor_waste || 0).toFixed(2);
        const aGradeWeight = gramsToLbs(finalAuditData.a_grade_weight).toFixed(2);
        const bGradeWeight = gramsToLbs(finalAuditData.b_grade_weight).toFixed(2);

        if (parseFloat(stemWeight) > 0) setStemsTotes([{ weight: stemWeight }]);
        if (parseFloat(trimWeight) > 0) setTrimTotes([{ weight: trimWeight }]);
        if (parseFloat(moldWeight) > 0) setMoldTotes([{ weight: moldWeight }]);
        if (parseFloat(floorWasteWeight) > 0) setFloorWasteTotes([{ weight: floorWasteWeight }]);
        if (parseFloat(aGradeWeight) > 0) setAGradeTotes([{ weight: aGradeWeight }]);
        if (parseFloat(bGradeWeight) > 0) setBGradeTotes([{ weight: bGradeWeight }]);
      }
    };
    init();
  }, [coc.id]);

  const addTote = (setter: React.Dispatch<React.SetStateAction<ToteEntry[]>>) => {
    setter(prev => [...prev, { weight: '' }]);
  };

  const removeTote = (setter: React.Dispatch<React.SetStateAction<ToteEntry[]>>, index: number) => {
    setter(prev => prev.filter((_, i) => i !== index));
  };

  const updateTote = (setter: React.Dispatch<React.SetStateAction<ToteEntry[]>>, index: number, weight: string) => {
    setter(prev => {
      const updated = [...prev];
      updated[index] = { weight };
      return updated;
    });
  };

  const calculateTotalFromTotes = (totes: ToteEntry[]) => {
    return totes.reduce((sum, tote) => sum + (parseFloat(tote.weight) || 0), 0);
  };

  const toggleUnit = () => {
    const newUseGrams = !useGrams;
    const conversionFactor = newUseGrams ? 454 : 1 / 454;

    const convertTotes = (totes: ToteEntry[]) =>
      totes.map(tote => ({
        weight: tote.weight ? (parseFloat(tote.weight) * conversionFactor).toFixed(2) : ''
      }));

    setStemsTotes(convertTotes(stemsTotes));
    setTrimTotes(convertTotes(trimTotes));
    setMoldTotes(convertTotes(moldTotes));
    setFloorWasteTotes(convertTotes(floorWasteTotes));
    setAGradeTotes(convertTotes(aGradeTotes));
    setBGradeTotes(convertTotes(bGradeTotes));

    setUseGrams(newUseGrams);
  };

  const calculateTotal = () => {
    let total = calculateTotalFromTotes(moldTotes) + calculateTotalFromTotes(floorWasteTotes);

    if (coc.services.includes('machine_trim') || coc.services.includes('hand_trim')) {
      total += calculateTotalFromTotes(aGradeTotes) + calculateTotalFromTotes(bGradeTotes);
    } else {
      total += calculateTotalFromTotes(aGradeTotes);
    }

    if (coc.services.includes('bucking') || coc.services.includes('machine_trim') || coc.services.includes('hand_trim')) {
      total += calculateTotalFromTotes(stemsTotes);
    }

    if (coc.services.includes('machine_trim') || coc.services.includes('hand_trim')) {
      total += calculateTotalFromTotes(trimTotes);
    }

    return total;
  };

  const convertToGrams = (value: number) => {
    return useGrams ? value : lbsToGrams(value);
  };

  const convertFromGrams = (grams: number) => {
    return useGrams ? grams : gramsToLbs(grams);
  };

  const handleSave = async (complete: boolean) => {
    setLoading(true);
    setError(null);

    try {
      const totalWeightGrams = convertToGrams(calculateTotal());
      const variance = totalWeightGrams - comparisonWeight;

      const stemsWeightGrams = convertToGrams(calculateTotalFromTotes(stemsTotes));
      const additionalStemsGrams = stemsWeightGrams - totalStemsFromPreviousStages;

      const data = {
        coc_id: coc.id,
        stems_weight: stemsWeightGrams,
        additional_stems_weight: Math.max(0, additionalStemsGrams),
        trim_weight: convertToGrams(calculateTotalFromTotes(trimTotes)),
        waste_weight: convertToGrams(calculateTotalFromTotes(moldTotes)),
        floor_waste: convertToGrams(calculateTotalFromTotes(floorWasteTotes)),
        a_grade_weight: convertToGrams(calculateTotalFromTotes(aGradeTotes)),
        b_grade_weight: convertToGrams(calculateTotalFromTotes(bGradeTotes)),
        total_weight: totalWeightGrams,
        variance_from_intake: variance,
        recorded_by: recordedBy,
        notes: notes.trim() || null,
      };

      if (finalAuditData) {
        const { error: updateError } = await supabase
          .from('final_audit')
          .update(data)
          .eq('id', finalAuditData.id);

        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase.from('final_audit').insert(data);

        if (insertError) throw insertError;
      }

      if (complete && coc.current_stage === 'final_audit') {
        await checkAndAlertVariance({
          cocId: coc.id,
          currentStage: 'final_audit',
          previousWeight: comparisonWeight,
          currentWeight: totalWeightGrams,
          weightUnit: coc.manifest_weight_unit || 'g',
        });

        const { error: updateCOCError } = await supabase
          .from('cocs')
          .update({ current_stage: 'completed', completed: true })
          .eq('id', coc.id);

        if (updateCOCError) throw updateCOCError;
      }

      onComplete();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
  };

  const handleUncomplete = async () => {
    setLoading(true);
    setError(null);

    try {
      const { error: updateCOCError } = await supabase
        .from('cocs')
        .update({ current_stage: 'final_audit', completed: false })
        .eq('id', coc.id);

      if (updateCOCError) throw updateCOCError;

      onComplete();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const totalWeight = calculateTotal();
  const totalWeightGrams = convertToGrams(totalWeight);
  const variance = totalWeightGrams - comparisonWeight;
  const variancePercentage = comparisonWeight > 0 ? ((variance / comparisonWeight) * 100).toFixed(2) : '0';
  const hasSignificantVariance = Math.abs(parseFloat(variancePercentage)) > 2;

  const displayWeight = (grams: number) => {
    const converted = convertFromGrams(grams);
    return `${converted.toFixed(2)} ${useGrams ? 'g' : 'lbs'}`;
  };

  const getButtonColorClasses = (color: string) => {
    const colorMap: Record<string, string> = {
      green: 'bg-green-800 hover:bg-green-900',
      blue: 'bg-blue-800 hover:bg-blue-900',
      slate: 'bg-slate-800 hover:bg-slate-900',
      purple: 'bg-purple-800 hover:bg-purple-900',
      rose: 'bg-rose-800 hover:bg-rose-900',
      red: 'bg-red-800 hover:bg-red-900',
    };
    return colorMap[color] || colorMap.rose;
  };

  const renderToteSection = (
    title: string,
    totes: ToteEntry[],
    setter: React.Dispatch<React.SetStateAction<ToteEntry[]>>,
    color: string = 'rose'
  ) => (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-gray-700">{title}</label>
        <button
          type="button"
          onClick={() => addTote(setter)}
          className={`flex items-center px-2 py-1 text-white rounded-lg transition-colors text-xs ${getButtonColorClasses(color)}`}
        >
          <Plus className="w-3 h-3 mr-1" />
          Add Tote
        </button>
      </div>
      <div className="space-y-2">
        {totes.map((tote, index) => (
          <div key={index} className="flex items-center gap-2">
            <div className="flex-1">
              <WeightInput
                label={`Tote ${index + 1}`}
                value={tote.weight}
                onChange={(value) => updateTote(setter, index, value)}
                unit={useGrams ? 'g' : 'lbs'}
                hideUnitToggle={true}
                required={false}
              />
            </div>
            {totes.length > 1 && (
              <button
                type="button"
                onClick={() => removeTote(setter, index)}
                className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors mt-6"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="text-sm font-semibold text-gray-700 pl-2">
        Total: {calculateTotalFromTotes(totes).toFixed(2)} {useGrams ? 'g' : 'lbs'}
      </div>
    </div>
  );

  return (
    <div className="bg-white rounded-xl shadow-md p-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center">
          <ClipboardCheck className="w-8 h-8 text-rose-800 mr-3" />
          <h3 className="text-2xl font-bold text-gray-900">Final Audit</h3>
        </div>
        {completedAt && (
          <div className="flex items-center text-sm text-gray-600">
            <Clock className="w-4 h-4 mr-1" />
            <span>Completed: {formatTimestamp(completedAt)}</span>
          </div>
        )}
      </div>

      <div className="mb-6 p-4 bg-slate-50 border border-slate-200 rounded-lg">
        <h4 className="text-sm font-semibold text-slate-900 mb-2">Strain Information</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
          <div>
            <span className="text-slate-800 font-medium">Strain Name:</span>
            <div className="text-slate-900 font-semibold">{coc.strain_name}</div>
          </div>
          {coc.package_tag && (
            <div>
              <span className="text-slate-800 font-medium">Package Tag:</span>
              <div className="text-slate-900 font-semibold">{coc.package_tag}</div>
            </div>
          )}
        </div>
      </div>

      <p className="text-gray-600 mb-6">
        Final reconciliation of all weights. This will compare the total output weight against the
        intake weight.
      </p>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {hasSignificantVariance && totalWeight > 0 && (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg flex items-start">
          <AlertTriangle className="w-5 h-5 text-amber-600 mr-2 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-amber-800">
            <strong>Warning:</strong> Variance exceeds 2%. Please verify all weights are accurate.
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-gray-50 rounded-lg p-4 mb-6">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-semibold text-gray-700">Previous Stage Totals</h4>
            <button
              type="button"
              onClick={toggleUnit}
              className="flex items-center gap-2 px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <Scale className="w-4 h-4" />
              {useGrams ? 'Switch to lbs' : 'Switch to g'}
            </button>
          </div>
          <div className="space-y-2">
            <p className="text-sm text-gray-600">
              {comparisonLabel} Weight: <span className="font-semibold">{displayWeight(comparisonWeight)}</span>
            </p>
            <p className="text-sm text-slate-700">
              Total Stems from All Stages: <span className="font-semibold">{displayWeight(totalStemsFromPreviousStages)}</span>
            </p>
            <p className="text-sm text-purple-600">
              Total Trim from All Stages: <span className="font-semibold">{displayWeight(totalTrimFromPreviousStages)}</span>
            </p>
            <p className="text-sm text-rose-800">
              Total Mold from All Stages: <span className="font-semibold">{displayWeight(totalMoldFromPreviousStages)}</span>
            </p>
            <p className="text-sm text-red-600">
              Total Floor Waste from All Stages: <span className="font-semibold">{displayWeight(totalFloorWasteFromPreviousStages)}</span>
            </p>
          </div>
        </div>

        <div className="space-y-6">
          <h4 className="text-lg font-semibold text-gray-900">Final Weights (in {useGrams ? 'Grams' : 'Pounds'})</h4>

          {(coc.services.includes('machine_trim') || coc.services.includes('hand_trim')) ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {renderToteSection("A's Weight", aGradeTotes, setAGradeTotes, 'green')}
              {renderToteSection("B's Weight", bGradeTotes, setBGradeTotes, 'blue')}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {renderToteSection('Bud Weight', aGradeTotes, setAGradeTotes, 'green')}
            </div>
          )}

          {(coc.services.includes('bucking') || coc.services.includes('machine_trim') || coc.services.includes('hand_trim')) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {renderToteSection('Stems Weight', stemsTotes, setStemsTotes, 'slate')}
            </div>
          )}

          {(coc.services.includes('machine_trim') || coc.services.includes('hand_trim')) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {renderToteSection('Trim Weight', trimTotes, setTrimTotes, 'purple')}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {renderToteSection('Mold Weight', moldTotes, setMoldTotes, 'rose')}
            {renderToteSection('Floor Waste Weight', floorWasteTotes, setFloorWasteTotes, 'red')}
          </div>
        </div>

        <div
          className={`rounded-lg p-6 ${
            hasSignificantVariance ? 'bg-amber-50 border border-amber-200' : 'bg-rose-50 border border-orange-200'
          }`}
        >
          <h4 className="text-lg font-semibold text-gray-900 mb-4">Reconciliation Summary</h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <span className="text-sm text-gray-600">Intake Weight:</span>
              <div className="text-xl font-bold text-gray-900">{displayWeight(comparisonWeight)}</div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Total Output:</span>
              <div className="text-xl font-bold text-gray-900">{displayWeight(totalWeightGrams)}</div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Variance:</span>
              <div
                className={`text-xl font-bold ${
                  variance > 0 ? 'text-slate-700' : variance < 0 ? 'text-red-600' : 'text-gray-900'
                }`}
              >
                {variance > 0 ? '+' : ''}
                {displayWeight(variance)}
              </div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Variance %:</span>
              <div
                className={`text-xl font-bold ${
                  hasSignificantVariance ? 'text-red-600' : 'text-gray-900'
                }`}
              >
                {parseFloat(variancePercentage) > 0 ? '+' : ''}
                {variancePercentage}%
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-gray-200">
            <h5 className="text-sm font-semibold text-gray-700 mb-2">Breakdown:</h5>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-sm">
              <div>
                <span className="text-gray-600">Stems:</span>
                <div className="font-semibold text-gray-900">
                  {calculateTotalFromTotes(stemsTotes).toFixed(2)} {useGrams ? 'g' : 'lbs'}
                </div>
              </div>
              <div>
                <span className="text-gray-600">Trim:</span>
                <div className="font-semibold text-gray-900">
                  {calculateTotalFromTotes(trimTotes).toFixed(2)} {useGrams ? 'g' : 'lbs'}
                </div>
              </div>
              <div>
                <span className="text-gray-600">Mold:</span>
                <div className="font-semibold text-gray-900">
                  {calculateTotalFromTotes(moldTotes).toFixed(2)} {useGrams ? 'g' : 'lbs'}
                </div>
              </div>
              <div>
                <span className="text-gray-600">A-Grade:</span>
                <div className="font-semibold text-gray-900">
                  {calculateTotalFromTotes(aGradeTotes).toFixed(2)} {useGrams ? 'g' : 'lbs'}
                </div>
              </div>
              <div>
                <span className="text-gray-600">B-Grade:</span>
                <div className="font-semibold text-gray-900">
                  {calculateTotalFromTotes(bGradeTotes).toFixed(2)} {useGrams ? 'g' : 'lbs'}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Recorded By</label>
          <input
            type="text"
            value={recordedBy}
            onChange={(e) => setRecordedBy(e.target.value)}
            required
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
            placeholder="Your name"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Notes (Shipping Room Information)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
            placeholder="Enter rack placement or other shipping room details..."
            rows={3}
          />
        </div>

        <div className="flex gap-4">
          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={loading}
            className="flex-1 flex items-center justify-center px-6 py-3 bg-gray-600 text-white rounded-lg font-semibold hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-5 h-5 mr-2" />
            {loading ? 'Saving...' : 'Save Progress'}
          </button>
          {coc.completed ? (
            <button
              type="button"
              onClick={handleUncomplete}
              disabled={loading}
              className="flex-1 flex items-center justify-center px-6 py-3 bg-amber-600 text-white rounded-lg font-semibold hover:bg-amber-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-5 h-5 mr-2" />
              {loading ? 'Updating...' : 'Uncomplete Audit'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSave(true)}
              disabled={loading}
              className="flex-1 flex items-center justify-center px-6 py-3 bg-rose-800 text-white rounded-lg font-semibold hover:bg-rose-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-5 h-5 mr-2" />
              {loading ? 'Saving...' : 'Complete Final Audit'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
