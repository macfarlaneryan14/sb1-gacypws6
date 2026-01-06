import { useState, useEffect, useRef } from 'react';
import { useSupabase } from '../../lib/supabase';
import { Save, Plus, Trash2, Scissors, Clock } from 'lucide-react';
import type { COC, TrimmingOutTote } from '../../types';
import WeightInput from '../WeightInput';
import { lbsToGrams, formatTimestamp } from '../../lib/stageUtils';
import { checkAndAlertVariance } from '../../lib/varianceAlert';

interface TrimmingOutStageProps {
  coc: COC;
  onComplete: () => void;
}

interface ToteInput {
  tote_number: number;
  bigs_weight: string;
  smalls_weight: string;
  trim_weight: string;
  waste_weight: string;
  additional_stems_weight: string;
  floor_waste: string;
}

export default function TrimmingOutStage({ coc, onComplete }: TrimmingOutStageProps) {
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

  const loadInputWeight = async () => {
    try {
      const { data, error } = await supabase
        .from('trimming_totes')
        .select('bigs_weight, smalls_weight')
        .eq('coc_id', coc.id);

      if (error) throw error;

      const total = data?.reduce((sum, t) => sum + t.bigs_weight + t.smalls_weight, 0) || 0;
      setInputWeight(total);
    } catch (err) {
      console.error('Error loading input weight:', err);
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
        .from('trimming_out_totes')
        .select('*')
        .eq('coc_id', coc.id)
        .order('tote_number');

      if (error) throw error;

      if (data && data.length > 0) {
        setTotes(data.map((t: TrimmingOutTote) => ({
          tote_number: t.tote_number,
          bigs_weight: t.bigs_weight.toString(),
          smalls_weight: t.smalls_weight.toString(),
          trim_weight: t.trim_weight.toString(),
          waste_weight: t.waste_weight.toString(),
          additional_stems_weight: (t.additional_stems_weight || 0).toString(),
          floor_waste: (t.floor_waste || 0).toString(),
        })));
        setRecordedBy(data[0].recorded_by);
        setCompletedAt(data[0].recorded_at);
      } else {
        setTotes([{ tote_number: 1, bigs_weight: '', smalls_weight: '', trim_weight: '', waste_weight: '', additional_stems_weight: '0', floor_waste: '' }]);
      }
    } catch (err: any) {
      console.error('Error loading totes:', err);
      setTotes([{ tote_number: 1, bigs_weight: '', smalls_weight: '', trim_weight: '', waste_weight: '', additional_stems_weight: '0' }]);
    } finally {
      setLoadingTotes(false);
    }
  };

  const addTote = () => {
    const nextNumber = totes.length > 0 ? Math.max(...totes.map((t) => t.tote_number)) + 1 : 1;
    setTotes([...totes, { tote_number: nextNumber, bigs_weight: '', smalls_weight: '', trim_weight: '', waste_weight: '', additional_stems_weight: '0', floor_waste: '' }]);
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
      trim_weight: tote.trim_weight ? (parseFloat(tote.trim_weight) * conversionFactor).toFixed(2) : '',
      waste_weight: tote.waste_weight ? (parseFloat(tote.waste_weight) * conversionFactor).toFixed(2) : '',
      additional_stems_weight: tote.additional_stems_weight ? (parseFloat(tote.additional_stems_weight) * conversionFactor).toFixed(2) : '',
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
    const totalTrim = totes.reduce((sum, t) => sum + convertToManifestUnit(parseFloat(t.trim_weight) || 0), 0);
    const totalMold = totes.reduce((sum, t) => sum + convertToManifestUnit(parseFloat(t.waste_weight) || 0), 0);
    const totalStems = totes.reduce((sum, t) => sum + convertToManifestUnit(parseFloat(t.additional_stems_weight) || 0), 0);
    const totalFloorWaste = totes.reduce((sum, t) => sum + convertToManifestUnit(parseFloat(t.floor_waste) || 0), 0);
    const total = totalBigs + totalSmalls + totalTrim + totalMold + totalStems + totalFloorWaste;
    return { totalBigs, totalSmalls, totalTrim, totalMold, totalStems, totalFloorWaste, total };
  };

  const handleSave = async (complete: boolean) => {
    setLoading(true);
    setError(null);

    try {
      const { error: deleteError } = await supabase
        .from('trimming_out_totes')
        .delete()
        .eq('coc_id', coc.id);

      if (deleteError) throw deleteError;

      const toteInserts = totes
        .filter((t) => t.bigs_weight || t.smalls_weight || t.trim_weight || t.waste_weight || t.floor_waste)
        .map((t) => {
          const bigsWeight = parseFloat(t.bigs_weight) || 0;
          const smallsWeight = parseFloat(t.smalls_weight) || 0;
          const trimWeight = parseFloat(t.trim_weight) || 0;
          const wasteWeight = parseFloat(t.waste_weight) || 0;
          const stemsWeight = parseFloat(t.additional_stems_weight) || 0;
          const floorWaste = parseFloat(t.floor_waste) || 0;

          return {
            coc_id: coc.id,
            tote_number: t.tote_number,
            bigs_weight: weightUnit === 'lbs' ? lbsToGrams(bigsWeight) : bigsWeight,
            smalls_weight: weightUnit === 'lbs' ? lbsToGrams(smallsWeight) : smallsWeight,
            trim_weight: weightUnit === 'lbs' ? lbsToGrams(trimWeight) : trimWeight,
            waste_weight: weightUnit === 'lbs' ? lbsToGrams(wasteWeight) : wasteWeight,
            additional_stems_weight: weightUnit === 'lbs' ? lbsToGrams(stemsWeight) : stemsWeight,
            floor_waste: weightUnit === 'lbs' ? lbsToGrams(floorWaste) : floorWaste,
            recorded_by: recordedBy,
          };
        });

      if (toteInserts.length === 0) {
        throw new Error('Please add at least one tote with a weight');
      }

      const { error: insertError } = await supabase.from('trimming_out_totes').insert(toteInserts);

      if (insertError) throw insertError;

      if (complete && coc.current_stage === 'trimming_out') {
        const totals = calculateTotals();
        const currentWeightInGrams = coc.manifest_weight_unit === 'lb' ? lbsToGrams(totals.totalBigs + totals.totalSmalls) : (totals.totalBigs + totals.totalSmalls);

        await checkAndAlertVariance({
          cocId: coc.id,
          currentStage: 'trimming_out',
          previousWeight: inputWeight,
          currentWeight: currentWeightInGrams,
          weightUnit: coc.manifest_weight_unit || 'g',
        });

        const { error: updateCOCError } = await supabase
          .from('cocs')
          .update({ current_stage: 'bagging_in' })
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
          <Scissors className="w-8 h-8 text-rose-800 mr-3" />
          <h3 className="text-2xl font-bold text-gray-900">Hand Trimming Out</h3>
        </div>
        {completedAt && (
          <div className="flex items-center text-sm text-gray-600">
            <Clock className="w-4 h-4 mr-1" />
            <span>Completed: {formatTimestamp(completedAt)}</span>
          </div>
        )}
      </div>

      <p className="text-gray-600 mb-6">
        Record the output from hand trimming for each tote (bigs, smalls, trim, waste, additional stems).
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
          <div className="text-sm font-medium text-slate-900 mb-1">Input from Hand Trimming (Bigs + Smalls)</div>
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

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <WeightInput
                    ref={(el) => toteRefs.current[index] = el}
                    label="Bigs (A-Grade)"
                    value={tote.bigs_weight}
                    onChange={(value) => updateTote(index, 'bigs_weight', value)}
                    unit={weightUnit}
                    onUnitChange={handleUnitChange}
                  />

                  <WeightInput
                    label="Unfinished Bud"
                    value={tote.smalls_weight}
                    onChange={(value) => updateTote(index, 'smalls_weight', value)}
                    unit={weightUnit}
                    onUnitChange={handleUnitChange}
                  />

                  <WeightInput
                    label="Trim"
                    value={tote.trim_weight}
                    onChange={(value) => updateTote(index, 'trim_weight', value)}
                    unit={weightUnit}
                    onUnitChange={handleUnitChange}
                  />

                  <WeightInput
                    label="Mold"
                    value={tote.waste_weight}
                    onChange={(value) => updateTote(index, 'waste_weight', value)}
                    unit={weightUnit}
                    onUnitChange={handleUnitChange}
                  />

                  <WeightInput
                    label="Additional Stems"
                    value={tote.additional_stems_weight}
                    onChange={(value) => updateTote(index, 'additional_stems_weight', value)}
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
                      const trim = convertToManifestUnit(parseFloat(tote.trim_weight) || 0);
                      const waste = convertToManifestUnit(parseFloat(tote.waste_weight) || 0);
                      const stems = convertToManifestUnit(parseFloat(tote.additional_stems_weight) || 0);
                      const floorWaste = convertToManifestUnit(parseFloat(tote.floor_waste) || 0);
                      return (bigs + smalls + trim + waste + stems + floorWaste).toFixed(2);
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
              <span className="text-sm text-gray-600">Total Bigs:</span>
              <div className="text-xl font-bold text-gray-900">{totals.totalBigs.toFixed(2)} {weightUnit}</div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Total Unfinished Bud:</span>
              <div className="text-xl font-bold text-gray-900">{totals.totalSmalls.toFixed(2)} {weightUnit}</div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Total Trim:</span>
              <div className="text-xl font-bold text-gray-900">{totals.totalTrim.toFixed(2)} {weightUnit}</div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Total Mold:</span>
              <div className="text-xl font-bold text-gray-900">{totals.totalMold.toFixed(2)} {weightUnit}</div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Total Floor Waste:</span>
              <div className="text-xl font-bold text-gray-900">{totals.totalFloorWaste.toFixed(2)} {weightUnit}</div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Total Stems:</span>
              <div className="text-xl font-bold text-gray-900">{totals.totalStems.toFixed(2)} {weightUnit}</div>
            </div>
          </div>
          <div className="pt-4 border-t border-orange-300 grid grid-cols-2 gap-4">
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
            type="button"
            onClick={() => handleSave(true)}
            disabled={loading}
            className="flex-1 flex items-center justify-center px-6 py-3 bg-rose-800 text-white rounded-lg font-semibold hover:bg-rose-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-5 h-5 mr-2" />
            {loading ? 'Saving...' : 'Complete Hand Trimming Out'}
          </button>
        </div>
      </form>
    </div>
  );
}
