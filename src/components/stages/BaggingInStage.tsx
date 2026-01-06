import { useState, useEffect, useRef } from 'react';
import { useSupabase } from '../../lib/supabase';
import { Save, Plus, Trash2, Package, Clock } from 'lucide-react';
import type { COC, BaggingInTote } from '../../types';
import WeightInput from '../WeightInput';
import { lbsToGrams, formatTimestamp } from '../../lib/stageUtils';
import { checkAndAlertVariance } from '../../lib/varianceAlert';

interface BaggingInStageProps {
  coc: COC;
  onComplete: () => void;
}

interface ToteInput {
  tote_number: number;
  bigs_weight: string;
  smalls_weight: string;
  floor_waste: string;
}

export default function BaggingInStage({ coc, onComplete }: BaggingInStageProps) {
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
      const services = coc.services || [];

      if (services.includes('hand_trim')) {
        const { data, error } = await supabase
          .from('trimming_out_totes')
          .select('bigs_weight, smalls_weight')
          .eq('coc_id', coc.id);

        if (error) throw error;
        const total = data?.reduce((sum, t) => sum + t.bigs_weight + t.smalls_weight, 0) || 0;
        setInputWeight(total);
      } else if (services.includes('machine_trim')) {
        const { data, error } = await supabase
          .from('machine_trim_out_totes')
          .select('bud_weight')
          .eq('coc_id', coc.id);

        if (error) throw error;
        const total = data?.reduce((sum, t) => sum + t.bud_weight, 0) || 0;
        setInputWeight(total);
      }
    } catch (err) {
      console.error('Error loading input weight:', err);
    }
  };

  const loadExistingTotes = async () => {
    try {
      const { data, error } = await supabase
        .from('bagging_in_totes')
        .select('*')
        .eq('coc_id', coc.id)
        .order('tote_number');

      if (error) throw error;

      if (data && data.length > 0) {
        setTotes(data.map((t: BaggingInTote) => ({
          tote_number: t.tote_number,
          bigs_weight: t.bigs_weight.toString(),
          smalls_weight: t.smalls_weight.toString(),
          floor_waste: (t.floor_waste || 0).toString(),
        })));
        setRecordedBy(data[0].recorded_by);
        setCompletedAt(data[0].recorded_at);
      } else {
        setTotes([{ tote_number: 1, bigs_weight: '', smalls_weight: '', floor_waste: '' }]);
      }
    } catch (err: any) {
      console.error('Error loading totes:', err);
      setTotes([{ tote_number: 1, bigs_weight: '', smalls_weight: '' }]);
    } finally {
      setLoadingTotes(false);
    }
  };

  const addTote = () => {
    const nextNumber = totes.length > 0 ? Math.max(...totes.map((t) => t.tote_number)) + 1 : 1;
    setTotes([...totes, { tote_number: nextNumber, bigs_weight: '', smalls_weight: '', floor_waste: '' }]);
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
    updated[index][field] = value;
    setTotes(updated);
  };

  const handleUnitChange = (newUnit: 'g' | 'lbs') => {
    const conversionFactor = newUnit === 'lbs' ? 1 / 454 : 454;
    const updated = totes.map(tote => ({
      ...tote,
      bigs_weight: tote.bigs_weight ? (parseFloat(tote.bigs_weight) * conversionFactor).toFixed(2) : '',
      smalls_weight: tote.smalls_weight ? (parseFloat(tote.smalls_weight) * conversionFactor).toFixed(2) : '',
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

    const totalBigs = totes.reduce((sum, t) => sum + convertToManifestUnit(parseFloat(t.bigs_weight) || 0), 0);
    const totalSmalls = totes.reduce((sum, t) => sum + convertToManifestUnit(parseFloat(t.smalls_weight) || 0), 0);
    const total = totalBigs + totalSmalls;
    return { totalBigs, totalSmalls, total };
  };

  const handleSave = async (complete: boolean) => {
    setLoading(true);
    setError(null);

    try {
      const { error: deleteError } = await supabase
        .from('bagging_in_totes')
        .delete()
        .eq('coc_id', coc.id);

      if (deleteError) throw deleteError;

      const toteInserts = totes
        .filter((t) => t.bigs_weight || t.smalls_weight || t.floor_waste)
        .map((t) => {
          const bigsWeight = parseFloat(t.bigs_weight) || 0;
          const smallsWeight = parseFloat(t.smalls_weight) || 0;
          const floorWaste = parseFloat(t.floor_waste) || 0;

          return {
            coc_id: coc.id,
            tote_number: t.tote_number,
            bigs_weight: weightUnit === 'lbs' ? lbsToGrams(bigsWeight) : bigsWeight,
            smalls_weight: weightUnit === 'lbs' ? lbsToGrams(smallsWeight) : smallsWeight,
            floor_waste: weightUnit === 'lbs' ? lbsToGrams(floorWaste) : floorWaste,
            recorded_by: recordedBy,
          };
        });

      if (toteInserts.length === 0) {
        throw new Error('Please add at least one tote with a weight');
      }

      const { error: insertError } = await supabase.from('bagging_in_totes').insert(toteInserts);

      if (insertError) throw insertError;

      if (complete && coc.current_stage === 'bagging_in') {
        const totals = calculateTotals();
        const currentWeightInGrams = coc.manifest_weight_unit === 'lb' ? lbsToGrams(totals.total) : totals.total;

        await checkAndAlertVariance({
          cocId: coc.id,
          currentStage: 'bagging_in',
          previousWeight: inputWeight,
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

  if (loadingTotes) {
    return (
      <div className="bg-white rounded-xl shadow-md p-8">
        <div className="text-center text-gray-600">Loading...</div>
      </div>
    );
  }

  const totals = calculateTotals();
  const totalInGrams = coc.manifest_weight_unit === 'lb' ? lbsToGrams(totals.total) : totals.total;
  const variance = totalInGrams - inputWeight;
  const variancePercentage = inputWeight > 0 ? ((variance / inputWeight) * 100).toFixed(2) : '0';

  return (
    <div className="bg-white rounded-xl shadow-md p-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center">
          <Package className="w-8 h-8 text-slate-700 mr-3" />
          <h3 className="text-2xl font-bold text-gray-900">Bagging In</h3>
        </div>
        {completedAt && (
          <div className="flex items-center text-sm text-gray-600">
            <Clock className="w-4 h-4 mr-1" />
            <span>Completed: {formatTimestamp(completedAt)}</span>
          </div>
        )}
      </div>

      <p className="text-gray-600 mb-6">
        Record the bigs and smalls weight entering bagging for each tote.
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
          <div className="text-sm font-medium text-slate-900 mb-1">Maximum Input from Previous Stage</div>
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
              className="flex items-center px-3 py-1 bg-slate-700 text-white rounded-lg hover:bg-slate-800 transition-colors text-sm"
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
                    ref={(el) => toteRefs.current[index] = el}
                    label="Bigs (A-Grade)"
                    value={tote.bigs_weight}
                    onChange={(value) => updateTote(index, 'bigs_weight', value)}
                    unit={weightUnit}
                    onUnitChange={handleUnitChange}
                  />

                  <WeightInput
                    label="Smalls (B-Grade)"
                    value={tote.smalls_weight}
                    onChange={(value) => updateTote(index, 'smalls_weight', value)}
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
                      const bigs = convertToManifestUnit(parseFloat(tote.bigs_weight) || 0);
                      const smalls = convertToManifestUnit(parseFloat(tote.smalls_weight) || 0);
                      return (bigs + smalls).toFixed(2);
                    })()}{' '}
                    {coc.manifest_weight_unit || 'g'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-6">
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <span className="text-sm text-gray-600">Total Bigs:</span>
              <div className="text-xl font-bold text-gray-900">{totals.totalBigs.toFixed(2)} {weightUnit}</div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Total Smalls:</span>
              <div className="text-xl font-bold text-gray-900">{totals.totalSmalls.toFixed(2)} {weightUnit}</div>
            </div>
          </div>
          <div className="pt-4 border-t border-slate-300 grid grid-cols-2 gap-4">
            <div>
              <span className="text-sm text-gray-600">Total Weight:</span>
              <div className="text-xl font-bold text-gray-900">{totals.total.toFixed(2)} {weightUnit}</div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Variance:</span>
              <div
                className={`text-xl font-bold ${
                  variance > 0 ? 'text-slate-700' : variance < 0 ? 'text-red-600' : 'text-gray-900'
                }`}
              >
                {variance > 0 ? '+' : ''}
                {variance.toFixed(2)} g ({parseFloat(variancePercentage) > 0 ? '+' : ''}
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
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-transparent"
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
            className="flex-1 flex items-center justify-center px-6 py-3 bg-slate-700 text-white rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-5 h-5 mr-2" />
            {loading ? 'Saving...' : 'Complete Bagging In'}
          </button>
        </div>
      </form>
    </div>
  );
}
