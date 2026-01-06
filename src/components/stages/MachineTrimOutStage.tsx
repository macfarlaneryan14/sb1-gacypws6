import { useState, useEffect, useRef } from 'react';
import { useSupabase } from '../../lib/supabase';
import { Save, Plus, Trash2, Cog, Clock } from 'lucide-react';
import type { COC, MachineTrimOutTote } from '../../types';
import WeightInput from '../WeightInput';
import { lbsToGrams, formatTimestamp } from '../../lib/stageUtils';
import { checkAndAlertVariance } from '../../lib/varianceAlert';

interface MachineTrimOutStageProps {
  coc: COC;
  onComplete: () => void;
}

interface ToteInput {
  tote_number: number;
  trim_weight: string;
  bud_weight: string;
  floor_waste: string;
}

export default function MachineTrimOutStage({ coc, onComplete }: MachineTrimOutStageProps) {
  const supabase = useSupabase();
  const [totes, setTotes] = useState<ToteInput[]>([]);
  const [recordedBy, setRecordedBy] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingTotes, setLoadingTotes] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inputWeight, setInputWeight] = useState<number>(0);
  const [completedAt, setCompletedAt] = useState<string | null>(null);
  const [weightUnit, setWeightUnit] = useState<'g' | 'lbs'>('g');
  const [focusToteIndex, setFocusToteIndex] = useState<number | null>(null);
  const toteRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const init = async () => {
      await loadCurrentUser();
      await loadExistingTotes();
      await loadInputWeight();
    };
    init();
  }, [coc.id]);

  const loadCurrentUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user?.email && !recordedBy) {
      const username = user.email.split('@')[0];
      setRecordedBy(username);
    }
  };

  const loadInputWeight = async () => {
    try {
      const { data, error } = await supabase
        .from('machine_trim_totes')
        .select('bud_weight')
        .eq('coc_id', coc.id);

      if (error) throw error;

      const total = data?.reduce((sum, t) => sum + t.bud_weight, 0) || 0;
      setInputWeight(total);
    } catch (err) {
      console.error('Error loading input weight:', err);
    }
  };

  const loadExistingTotes = async () => {
    try {
      const { data, error } = await supabase
        .from('machine_trim_out_totes')
        .select('*')
        .eq('coc_id', coc.id)
        .order('tote_number');

      if (error) throw error;

      if (data && data.length > 0) {
        setTotes(data.map((t: MachineTrimOutTote) => ({
          tote_number: t.tote_number,
          trim_weight: t.trim_weight.toString(),
          bud_weight: t.bud_weight.toString(),
          floor_waste: (t.floor_waste || 0).toString(),
        })));
        setRecordedBy(data[0].recorded_by);
        setCompletedAt(data[0].recorded_at);
      } else {
        setTotes([{ tote_number: 1, trim_weight: '', bud_weight: '', floor_waste: '' }]);
      }
    } catch (err: any) {
      console.error('Error loading totes:', err);
      setTotes([{ tote_number: 1, trim_weight: '', bud_weight: '', floor_waste: '' }]);
    } finally {
      setLoadingTotes(false);
    }
  };

  const addTote = () => {
    const nextNumber = totes.length > 0 ? Math.max(...totes.map((t) => t.tote_number)) + 1 : 1;
    setTotes([...totes, { tote_number: nextNumber, trim_weight: '', bud_weight: '', floor_waste: '' }]);
    setFocusToteIndex(totes.length);
  };

  useEffect(() => {
    if (focusToteIndex !== null && toteRefs.current[focusToteIndex]) {
      toteRefs.current[focusToteIndex]?.focus();
      setFocusToteIndex(null);
    }
  }, [focusToteIndex, totes]);

  const removeTote = (index: number) => {
    setTotes(totes.filter((_, i) => i !== index));
  };

  const updateTote = (index: number, field: keyof ToteInput, value: string) => {
    const updated = [...totes];
    updated[index][field] = value as any;
    setTotes(updated);
  };

  const handleUnitChange = (newUnit: 'g' | 'lbs') => {
    const conversionFactor = newUnit === 'lbs' ? 1 / 454 : 454;
    const updated = totes.map(tote => ({
      ...tote,
      trim_weight: tote.trim_weight ? (parseFloat(tote.trim_weight) * conversionFactor).toFixed(2) : '',
      bud_weight: tote.bud_weight ? (parseFloat(tote.bud_weight) * conversionFactor).toFixed(2) : '',
      floor_waste: tote.floor_waste ? (parseFloat(tote.floor_waste) * conversionFactor).toFixed(2) : '',
    }));
    setTotes(updated);
    setWeightUnit(newUnit);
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

    const totalTrim = totes.reduce((sum, t) => sum + convertToManifestUnit(parseFloat(t.trim_weight) || 0), 0);
    const totalBuds = totes.reduce((sum, t) => sum + convertToManifestUnit(parseFloat(t.bud_weight) || 0), 0);
    return { totalTrim, totalBuds, total: totalTrim + totalBuds };
  };

  const handleSave = async (complete: boolean) => {
    setLoading(true);
    setError(null);

    try {
      const { error: deleteError } = await supabase
        .from('machine_trim_out_totes')
        .delete()
        .eq('coc_id', coc.id);

      if (deleteError) throw deleteError;

      const toteInserts = totes
        .filter((t) => t.trim_weight || t.bud_weight || t.floor_waste)
        .map((t) => {
          const trimWeight = parseFloat(t.trim_weight) || 0;
          const budWeight = parseFloat(t.bud_weight) || 0;
          const floorWaste = parseFloat(t.floor_waste) || 0;

          return {
            coc_id: coc.id,
            tote_number: t.tote_number,
            trim_weight: weightUnit === 'lbs' ? lbsToGrams(trimWeight) : trimWeight,
            bud_weight: weightUnit === 'lbs' ? lbsToGrams(budWeight) : budWeight,
            floor_waste: weightUnit === 'lbs' ? lbsToGrams(floorWaste) : floorWaste,
            recorded_by: recordedBy,
          };
        });

      if (toteInserts.length === 0) {
        throw new Error('Please add at least one tote with a weight');
      }

      const { error: insertError } = await supabase.from('machine_trim_out_totes').insert(toteInserts);

      if (insertError) throw insertError;

      if (complete && coc.current_stage === 'machine_trim_out') {
        const totals = calculateTotals();
        const currentWeightInGrams = coc.manifest_weight_unit === 'lb' ? lbsToGrams(totals.totalBuds) : totals.totalBuds;

        await checkAndAlertVariance({
          cocId: coc.id,
          currentStage: 'machine_trim_out',
          previousWeight: inputWeight,
          currentWeight: currentWeightInGrams,
          weightUnit: coc.manifest_weight_unit || 'g',
        });

        const services = coc.services || [];
        let nextStage = 'bagging_in';

        if (services.includes('hand_trim')) {
          nextStage = 'trimming';
        }

        const { error: updateCOCError } = await supabase
          .from('cocs')
          .update({ current_stage: nextStage })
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

  if (loadingTotes) {
    return (
      <div className="bg-white rounded-xl shadow-md p-8">
        <div className="text-center text-gray-600">Loading...</div>
      </div>
    );
  }

  const totals = calculateTotals();
  const inputWeightInManifestUnit = coc.manifest_weight_unit === 'lb' ? inputWeight / 454 : inputWeight;
  const variance = totals.total - inputWeightInManifestUnit;
  const variancePercentage = inputWeightInManifestUnit > 0 ? ((variance / inputWeightInManifestUnit) * 100).toFixed(2) : '0';

  return (
    <div className="bg-white rounded-xl shadow-md p-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center">
          <Cog className="w-8 h-8 text-purple-600 mr-3" />
          <h3 className="text-2xl font-bold text-gray-900">Machine Trim Out</h3>
        </div>
        {completedAt && (
          <div className="flex items-center text-sm text-gray-600">
            <Clock className="w-4 h-4 mr-1" />
            <span>Completed: {formatTimestamp(completedAt)}</span>
          </div>
        )}
      </div>

      <p className="text-gray-600 mb-6">
        Record the output from machine trimming for each tote.
      </p>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      <form
        onSubmit={(e) => { e.preventDefault(); }}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTote(); } }}
        className="space-y-6"
      >
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-4">
          <div className="text-sm font-medium text-slate-900 mb-1">Input from Machine Trim (Buds)</div>
          <div className="text-2xl font-bold text-slate-800">
            {(coc.manifest_weight_unit === 'lb' ? inputWeight / 454 : inputWeight).toFixed(2)} {coc.manifest_weight_unit || 'g'}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-4">
            <label className="block text-sm font-medium text-gray-700">Totes</label>
            <button
              type="button"
              onClick={addTote}
              className="flex items-center px-3 py-1 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors text-sm"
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
                    label="Bud Weight"
                    value={tote.bud_weight}
                    onChange={(value) => updateTote(index, 'bud_weight', value)}
                    unit={weightUnit}
                    onUnitChange={handleUnitChange}
                  />

                  <WeightInput
                    ref={(el) => toteRefs.current[index] = el}
                    label="Trim Weight"
                    value={tote.trim_weight}
                    onChange={(value) => updateTote(index, 'trim_weight', value)}
                    unit={weightUnit}
                    onUnitChange={handleUnitChange}
                  />

                  <WeightInput
                    label="Floor Waste"
                    value={tote.floor_waste}
                    onChange={(value) => updateTote(index, 'floor_waste', value)}
                    unit={weightUnit}
                    onUnitChange={handleUnitChange}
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
                      const trim = convertToManifestUnit(parseFloat(tote.trim_weight) || 0);
                      const bud = convertToManifestUnit(parseFloat(tote.bud_weight) || 0);
                      return (trim + bud).toFixed(2);
                    })()}{' '}
                    {coc.manifest_weight_unit || 'g'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-purple-50 border border-purple-200 rounded-lg p-6">
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <span className="text-sm text-gray-600">Total Buds:</span>
              <div className="text-xl font-bold text-gray-900">{totals.totalBuds.toFixed(2)} {coc.manifest_weight_unit || 'g'}</div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Total Trim:</span>
              <div className="text-xl font-bold text-gray-900">{totals.totalTrim.toFixed(2)} {coc.manifest_weight_unit || 'g'}</div>
            </div>
          </div>
          <div className="pt-4 border-t border-purple-300 grid grid-cols-2 gap-4">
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
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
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
            type="button"
            onClick={() => handleSave(true)}
            disabled={loading}
            className="flex-1 flex items-center justify-center px-6 py-3 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-5 h-5 mr-2" />
            {loading ? 'Saving...' : 'Complete Machine Trim Out'}
          </button>
        </div>
      </form>
    </div>
  );
}
