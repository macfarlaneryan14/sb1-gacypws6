import { useState, useEffect } from 'react';
import { useSupabase } from '../../lib/supabase';
import { Save, Plus, Trash2, Package2, Clock } from 'lucide-react';
import type { COC, BaggingTote as BaggingToteType } from '../../types';
import type { StageInputSource } from '../../lib/stageUtils';
import { lbsToGrams, formatTimestamp } from '../../lib/stageUtils';
import WeightInput from '../WeightInput';
import { checkAndAlertVariance } from '../../lib/varianceAlert';

interface BaggingStageProps {
  coc: COC;
  onComplete: () => void;
}

interface ToteInput {
  tote_number: number;
  a_grade_weight: string;
  b_grade_weight: string;
  trim_weight: string;
}

export default function BaggingStage({ coc, onComplete }: BaggingStageProps) {
  const supabase = useSupabase();
  const [totes, setTotes] = useState<ToteInput[]>([]);
  const [recordedBy, setRecordedBy] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingTotes, setLoadingTotes] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inputSource, setInputSource] = useState<StageInputSource>({ stage: '', weight: 0 });
  const [loadingInputWeight, setLoadingInputWeight] = useState(true);
  const [totalStems, setTotalStems] = useState(0);
  const [completedAt, setCompletedAt] = useState<string | null>(null);
  const [weightUnit, setWeightUnit] = useState<'g' | 'lbs'>('g');

  useEffect(() => {
    const init = async () => {
      await loadCurrentUser();
      await loadExistingTotes();
      await loadInputWeight();
      await loadTotalStems();
    };
    init();
  }, [coc.id]);

  const loadInputWeight = async () => {
    try {
      const { data, error } = await supabase
        .from('bagging_in_totes')
        .select('bigs_weight, smalls_weight')
        .eq('coc_id', coc.id);

      if (error) throw error;
      const total = data?.reduce((sum, t) => sum + t.bigs_weight + t.smalls_weight, 0) || 0;
      setInputSource({ stage: 'Bagging In', weight: total });
    } catch (err) {
      console.error('Error loading input weight:', err);
    } finally {
      setLoadingInputWeight(false);
    }
  };

  const loadTotalStems = async () => {
    try {
      const { data: buckingTotes } = await supabase
        .from('bucking_totes')
        .select('stem_weight')
        .eq('coc_id', coc.id);

      const { data: trimmingTotes } = await supabase
        .from('trimming_totes')
        .select('additional_stems_weight')
        .eq('coc_id', coc.id);

      const buckingStems = buckingTotes?.reduce((sum, t) => sum + t.stem_weight, 0) || 0;
      const trimmingStems = trimmingTotes?.reduce((sum, t) => sum + (t.additional_stems_weight || 0), 0) || 0;

      setTotalStems(buckingStems + trimmingStems);
    } catch (err) {
      console.error('Error loading total stems:', err);
    }
  };

  const loadCurrentUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user?.email && !recordedBy) {
      const username = user.email.split('@')[0];
      setRecordedBy(username);
    }
  };

  const loadExistingTotes = async () => {
    try {
      const { data, error } = await supabase
        .from('bagging_totes')
        .select('*')
        .eq('coc_id', coc.id)
        .order('tote_number');

      if (error) throw error;

      if (data && data.length > 0) {
        setTotes(data.map((t: BaggingToteType) => ({
          tote_number: t.tote_number,
          a_grade_weight: t.a_grade_weight.toString(),
          b_grade_weight: t.b_grade_weight.toString(),
          trim_weight: t.trim_weight.toString(),
        })));
        setRecordedBy(data[0].recorded_by);
        setCompletedAt(data[0].recorded_at);
      } else {
        setTotes([{ tote_number: 1, a_grade_weight: '', b_grade_weight: '', trim_weight: '' }]);
      }
    } catch (err: any) {
      console.error('Error loading totes:', err);
      setTotes([{ tote_number: 1, a_grade_weight: '', b_grade_weight: '', trim_weight: '' }]);
    } finally {
      setLoadingTotes(false);
    }
  };

  const addTote = () => {
    const nextNumber = totes.length > 0 ? Math.max(...totes.map((t) => t.tote_number)) + 1 : 1;
    setTotes([...totes, { tote_number: nextNumber, a_grade_weight: '', b_grade_weight: '', trim_weight: '' }]);
  };

  const removeTote = (index: number) => {
    setTotes(totes.filter((_, i) => i !== index));
  };

  const updateTote = (index: number, field: keyof ToteInput, value: string) => {
    const updated = [...totes];
    updated[index][field] = value as any;
    setTotes(updated);
  };

  const calculateTotals = () => {
    const convertToManifestUnit = (value: number) => {
      if (weightUnit === coc.manifest_weight_unit) {
        return value;
      }
      if (weightUnit === 'lbs' && coc.manifest_weight_unit === 'g') {
        return value * 454;
      }
      if (weightUnit === 'g' && coc.manifest_weight_unit === 'lb') {
        return value / 454;
      }
      return value;
    };

    const totalAGrade = totes.reduce((sum, t) => sum + convertToManifestUnit(parseFloat(t.a_grade_weight) || 0), 0);
    const totalBGrade = totes.reduce((sum, t) => sum + convertToManifestUnit(parseFloat(t.b_grade_weight) || 0), 0);
    const totalTrim = totes.reduce((sum, t) => sum + convertToManifestUnit(parseFloat(t.trim_weight) || 0), 0);
    return { totalAGrade, totalBGrade, totalTrim, total: totalAGrade + totalBGrade + totalTrim };
  };

  const handleSave = async (complete: boolean) => {
    setLoading(true);
    setError(null);

    try {
      const { data: existingTotes } = await supabase
        .from('bagging_totes')
        .select('id')
        .eq('coc_id', coc.id);

      if (existingTotes && existingTotes.length > 0) {
        const { error: deleteError } = await supabase
          .from('bagging_totes')
          .delete()
          .eq('coc_id', coc.id);

        if (deleteError) throw deleteError;
      }

      const toteInserts = totes
        .filter((t) => t.a_grade_weight || t.b_grade_weight || t.trim_weight)
        .map((t) => {
          const aGrade = parseFloat(t.a_grade_weight) || 0;
          const bGrade = parseFloat(t.b_grade_weight) || 0;
          const trimWeight = parseFloat(t.trim_weight) || 0;

          return {
            coc_id: coc.id,
            tote_number: t.tote_number,
            a_grade_weight: weightUnit === 'lbs' ? lbsToGrams(aGrade) : aGrade,
            b_grade_weight: weightUnit === 'lbs' ? lbsToGrams(bGrade) : bGrade,
            trim_weight: weightUnit === 'lbs' ? lbsToGrams(trimWeight) : trimWeight,
            recorded_by: recordedBy,
          };
        });

      if (toteInserts.length === 0) {
        throw new Error('Please add at least one tote with a weight');
      }

      const { error: insertError } = await supabase.from('bagging_totes').insert(toteInserts);

      if (insertError) throw insertError;

      if (complete && coc.current_stage === 'bagging') {
        const totals = calculateTotals();
        const currentWeightInGrams = coc.manifest_weight_unit === 'lb' ? lbsToGrams(totals.total) : totals.total;

        await checkAndAlertVariance({
          cocId: coc.id,
          currentStage: 'bagging',
          previousWeight: inputSource.weight,
          currentWeight: currentWeightInGrams,
          weightUnit: coc.manifest_weight_unit || 'g',
        });

        const { error: updateCOCError } = await supabase
          .from('cocs')
          .update({ current_stage: 'final_audit' })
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

  if (loadingTotes || loadingInputWeight) {
    return (
      <div className="bg-white rounded-xl shadow-md p-8">
        <div className="text-center text-gray-600">Loading...</div>
      </div>
    );
  }

  const totals = calculateTotals();
  const inputWeightInManifestUnit = coc.manifest_weight_unit === 'lb' ? inputSource.weight / 454 : inputSource.weight;
  const variance = totals.total - inputWeightInManifestUnit;
  const variancePercentage = inputWeightInManifestUnit > 0 ? ((variance / inputWeightInManifestUnit) * 100).toFixed(2) : '0';

  return (
    <div className="bg-white rounded-xl shadow-md p-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center">
          <Package2 className="w-8 h-8 text-rose-800 mr-3" />
          <h3 className="text-2xl font-bold text-gray-900">Bagging Out</h3>
        </div>
        {completedAt && (
          <div className="flex items-center text-sm text-gray-600">
            <Clock className="w-4 h-4 mr-1" />
            <span>Completed: {formatTimestamp(completedAt)}</span>
          </div>
        )}
      </div>

      <p className="text-gray-600 mb-6">
        Record the final weight breakdown after bagging for each tote.
      </p>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-4">
          <div className="text-sm font-medium text-slate-900 mb-1">Input from {inputSource.stage}</div>
          <div className="text-2xl font-bold text-slate-800">
            {(weightUnit === 'lbs' ? inputSource.weight / 454 : inputSource.weight).toFixed(2)} {weightUnit}
          </div>
          <div className="text-sm text-slate-700 mt-1">
            ({weightUnit === 'lbs'
              ? `${inputSource.weight.toFixed(2)} g`
              : `${(inputSource.weight / 454).toFixed(2)} lbs`
            })
          </div>
        </div>

        {totalStems > 0 && (
          <div className="bg-rose-50 border border-orange-200 rounded-lg p-4 mb-4">
            <div className="text-sm font-medium text-orange-900 mb-1">Total Stems (flows through from previous stages)</div>
            <div className="text-xl font-bold text-rose-900">{totalStems.toFixed(2)} {coc.manifest_weight_unit || 'g'}</div>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-4">
            <label className="block text-sm font-medium text-gray-700">Totes</label>
            <button
              type="button"
              onClick={addTote}
              className="flex items-center px-3 py-1 bg-rose-800 text-white rounded-lg hover:bg-rose-900 transition-colors text-sm"
            >
              <Plus className="w-4 h-4 mr-1" />
              Add Tote
            </button>
          </div>

          <div className="space-y-4">
            {totes.map((tote, index) => (
              <div key={index} className="bg-white border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-lg font-semibold text-gray-900">Tote #{tote.tote_number}</h4>
                  {totes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeTote(index)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <WeightInput
                    label="A-Grade Weight"
                    value={tote.a_grade_weight}
                    onChange={(value) => updateTote(index, 'a_grade_weight', value)}
                    unit={weightUnit}
                    onUnitChange={setWeightUnit}
                  />

                  <WeightInput
                    label="B-Grade Weight"
                    value={tote.b_grade_weight}
                    onChange={(value) => updateTote(index, 'b_grade_weight', value)}
                    unit={weightUnit}
                    onUnitChange={setWeightUnit}
                  />

                  <WeightInput
                    label="Additional Trim"
                    value={tote.trim_weight}
                    onChange={(value) => updateTote(index, 'trim_weight', value)}
                    unit={weightUnit}
                    onUnitChange={setWeightUnit}
                  />
                </div>

                <div className="mt-3 text-sm text-gray-600">
                  Tote Total:{' '}
                  <span className="font-semibold">
                    {(() => {
                      const convertToManifestUnit = (value: number) => {
                        if (weightUnit === coc.manifest_weight_unit) return value;
                        if (weightUnit === 'lbs' && coc.manifest_weight_unit === 'g') return value * 454;
                        if (weightUnit === 'g' && coc.manifest_weight_unit === 'lb') return value / 454;
                        return value;
                      };
                      const aGrade = convertToManifestUnit(parseFloat(tote.a_grade_weight) || 0);
                      const bGrade = convertToManifestUnit(parseFloat(tote.b_grade_weight) || 0);
                      const trim = convertToManifestUnit(parseFloat(tote.trim_weight) || 0);
                      return (aGrade + bGrade + trim).toFixed(2);
                    })()}{' '}
                    {coc.manifest_weight_unit || 'g'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-rose-50 border border-orange-200 rounded-lg p-6">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-4">
            <div>
              <span className="text-sm text-gray-600">Total A-Grade:</span>
              <div className="text-xl font-bold text-gray-900">{totals.totalAGrade.toFixed(2)} {coc.manifest_weight_unit || 'g'}</div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Total B-Grade:</span>
              <div className="text-xl font-bold text-gray-900">{totals.totalBGrade.toFixed(2)} {coc.manifest_weight_unit || 'g'}</div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Total Trim:</span>
              <div className="text-xl font-bold text-gray-900">{totals.totalTrim.toFixed(2)} {coc.manifest_weight_unit || 'g'}</div>
            </div>
          </div>
          <div className="pt-4 border-t border-orange-300 grid grid-cols-2 gap-4">
            <div>
              <span className="text-sm text-gray-600">Total Weight:</span>
              <div className="text-xl font-bold text-gray-900">{totals.total.toFixed(2)} {coc.manifest_weight_unit || 'g'}</div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Variance:</span>
              <div
                className={`text-xl font-bold ${
                  variance > 0 ? 'text-slate-700' : variance < 0 ? 'text-red-600' : 'text-gray-900'
                }`}
              >
                {variance > 0 ? '+' : ''}
                {variance.toFixed(2)} {coc.manifest_weight_unit || 'g'} ({parseFloat(variancePercentage) > 0 ? '+' : ''}
                {variancePercentage}%)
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
          <button
            type="submit"
            disabled={loading}
            className="flex-1 flex items-center justify-center px-6 py-3 bg-rose-800 text-white rounded-lg font-semibold hover:bg-rose-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-5 h-5 mr-2" />
            {loading ? 'Saving...' : 'Complete Bagging Out'}
          </button>
        </div>
      </form>
    </div>
  );
}
