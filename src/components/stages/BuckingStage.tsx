import { useState, useEffect, useRef } from 'react';
import { useSupabase } from '../../lib/supabase';
import { Save, Plus, Trash2, Package, Clock } from 'lucide-react';
import type { COC, BuckingTote } from '../../types';
import { getBuckingInputWeight, type StageInputSource, lbsToGrams, formatTimestamp } from '../../lib/stageUtils';
import { checkAndAlertVariance } from '../../lib/varianceAlert';
import WeightInput from '../WeightInput';

interface BuckingStageProps {
  coc: COC;
  buckingTotes: BuckingTote[];
  onComplete: () => void;
}

interface ToteInput {
  tote_number: number;
  bud_weight: string;
  stem_weight: string;
  floor_waste: string;
}

export default function BuckingStage({ coc, buckingTotes, onComplete }: BuckingStageProps) {
  const supabase = useSupabase();
  const [totes, setTotes] = useState<ToteInput[]>(
    buckingTotes.length > 0
      ? buckingTotes.map((t) => ({
          tote_number: t.tote_number,
          bud_weight: t.bud_weight.toString(),
          stem_weight: t.stem_weight.toString(),
          floor_waste: (t.floor_waste || 0).toString(),
        }))
      : [{ tote_number: 1, bud_weight: '', stem_weight: '', floor_waste: '' }]
  );
  const [recordedBy, setRecordedBy] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inputSource, setInputSource] = useState<StageInputSource>({ stage: '', weight: 0 });
  const [loadingInputWeight, setLoadingInputWeight] = useState(true);
  const [completedAt, setCompletedAt] = useState<string | null>(null);
  const [weightUnit, setWeightUnit] = useState<'g' | 'lbs'>('g');
  const [focusToteIndex, setFocusToteIndex] = useState<number | null>(null);
  const toteRefs = useRef<(HTMLInputElement | null)[]>([]);

  const addTote = () => {
    const nextNumber = totes.length > 0 ? Math.max(...totes.map((t) => t.tote_number)) + 1 : 1;
    setTotes([...totes, { tote_number: nextNumber, bud_weight: '', stem_weight: '', floor_waste: '' }]);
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
      bud_weight: tote.bud_weight ? (parseFloat(tote.bud_weight) * conversionFactor).toFixed(2) : '',
      stem_weight: tote.stem_weight ? (parseFloat(tote.stem_weight) * conversionFactor).toFixed(2) : '',
      floor_waste: tote.floor_waste ? (parseFloat(tote.floor_waste) * conversionFactor).toFixed(2) : '',
    }));
    setTotes(updated);
    setWeightUnit(newUnit);
  };

  useEffect(() => {
    const init = async () => {
      await loadCurrentUser();
      await loadInputWeight();
    };
    init();
  }, [coc.id]);

  const loadCurrentUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user?.email) {
      const username = user.email.split('@')[0];
      setRecordedBy(username);
    }
  };

  const loadInputWeight = async () => {
    try {
      const source = await getBuckingInputWeight(coc.id, coc.services || []);
      setInputSource(source);

      // Load existing bucking totes to get completion timestamp
      const { data } = await supabase
        .from('bucking_totes')
        .select('recorded_at')
        .eq('coc_id', coc.id)
        .limit(1);

      if (data && data.length > 0) {
        setCompletedAt(data[0].recorded_at);
      }
    } catch (err) {
      console.error('Error loading input weight:', err);
    } finally {
      setLoadingInputWeight(false);
    }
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

    const totalBuds = totes.reduce((sum, t) => sum + convertToManifestUnit(parseFloat(t.bud_weight) || 0), 0);
    const totalStems = totes.reduce((sum, t) => sum + convertToManifestUnit(parseFloat(t.stem_weight) || 0), 0);
    const totalFloorWaste = totes.reduce((sum, t) => sum + convertToManifestUnit(parseFloat(t.floor_waste) || 0), 0);
    return { totalBuds, totalStems, totalFloorWaste, total: totalBuds + totalStems + totalFloorWaste };
  };

  const handleSave = async (complete: boolean) => {
    setLoading(true);
    setError(null);

    try {
      if (buckingTotes.length > 0) {
        const { error: deleteError } = await supabase
          .from('bucking_totes')
          .delete()
          .eq('coc_id', coc.id);

        if (deleteError) throw deleteError;
      }

      const toteInserts = totes
        .filter((t) => t.bud_weight || t.stem_weight || t.floor_waste)
        .map((t) => {
          const budWeight = parseFloat(t.bud_weight) || 0;
          const stemWeight = parseFloat(t.stem_weight) || 0;
          const floorWaste = parseFloat(t.floor_waste) || 0;

          return {
            coc_id: coc.id,
            tote_number: t.tote_number,
            bud_weight: weightUnit === 'lbs' ? lbsToGrams(budWeight) : budWeight,
            stem_weight: weightUnit === 'lbs' ? lbsToGrams(stemWeight) : stemWeight,
            floor_waste: weightUnit === 'lbs' ? lbsToGrams(floorWaste) : floorWaste,
            recorded_by: recordedBy,
          };
        });

      if (toteInserts.length === 0) {
        throw new Error('Please add at least one tote with a weight');
      }

      const { error: insertError } = await supabase.from('bucking_totes').insert(toteInserts);

      if (insertError) throw insertError;

      if (complete && coc.current_stage === 'bucking') {
        await checkAndAlertVariance({
          cocId: coc.id,
          currentStage: 'bucking',
          previousWeight: inputWeightInManifestUnit,
          currentWeight: totals.totalBuds,
          weightUnit: coc.manifest_weight_unit || 'g',
        });

        const services = coc.services || ['drying', 'bucking', 'hand_trim'];
        let nextStage = 'final_audit';

        if (services.includes('machine_trim')) {
          nextStage = 'machine_trim';
        } else if (services.includes('hand_trim')) {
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

  if (loadingInputWeight) {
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
          <Package className="w-8 h-8 text-rose-800 mr-3" />
          <h3 className="text-2xl font-bold text-gray-900">Bucking Stage</h3>
        </div>
        {completedAt && (
          <div className="flex items-center text-sm text-gray-600">
            <Clock className="w-4 h-4 mr-1" />
            <span>Completed: {formatTimestamp(completedAt)}</span>
          </div>
        )}
      </div>

      <p className="text-gray-600 mb-6">
        Record the weight of buds and/or stems for each tote after bucking. You can enter either or both weights.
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
                    ref={(el) => toteRefs.current[index] = el}
                    label="Bud Weight"
                    value={tote.bud_weight}
                    onChange={(value) => updateTote(index, 'bud_weight', value)}
                    unit={weightUnit}
                    onUnitChange={handleUnitChange}
                  />

                  <WeightInput
                    label="Stem Weight"
                    value={tote.stem_weight}
                    onChange={(value) => updateTote(index, 'stem_weight', value)}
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
                      const budWeight = convertToManifestUnit(parseFloat(tote.bud_weight || '0'));
                      const stemWeight = convertToManifestUnit(parseFloat(tote.stem_weight || '0'));
                      const floorWaste = convertToManifestUnit(parseFloat(tote.floor_waste || '0'));
                      return (budWeight + stemWeight + floorWaste).toFixed(2);
                    })()}{' '}
                    {coc.manifest_weight_unit || 'g'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-rose-50 border border-orange-200 rounded-lg p-6">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-4">
            <div>
              <span className="text-sm text-gray-600">Total Buds:</span>
              <div className="text-xl font-bold text-gray-900">{totals.totalBuds.toFixed(2)} {coc.manifest_weight_unit || 'g'}</div>
              <div className="text-xs text-gray-500">({coc.manifest_weight_unit === 'lb' ? (totals.totalBuds * 454).toFixed(2) + ' g' : (totals.totalBuds / 454).toFixed(2) + ' lbs'})</div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Total Stems:</span>
              <div className="text-xl font-bold text-gray-900">{totals.totalStems.toFixed(2)} {coc.manifest_weight_unit || 'g'}</div>
              <div className="text-xs text-gray-500">({coc.manifest_weight_unit === 'lb' ? (totals.totalStems * 454).toFixed(2) + ' g' : (totals.totalStems / 454).toFixed(2) + ' lbs'})</div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Total Floor Waste:</span>
              <div className="text-xl font-bold text-gray-900">{totals.totalFloorWaste.toFixed(2)} {coc.manifest_weight_unit || 'g'}</div>
              <div className="text-xs text-gray-500">({coc.manifest_weight_unit === 'lb' ? (totals.totalFloorWaste * 454).toFixed(2) + ' g' : (totals.totalFloorWaste / 454).toFixed(2) + ' lbs'})</div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Total Weight:</span>
              <div className="text-xl font-bold text-gray-900">{totals.total.toFixed(2)} {coc.manifest_weight_unit || 'g'}</div>
              <div className="text-xs text-gray-500">({coc.manifest_weight_unit === 'lb' ? (totals.total * 454).toFixed(2) + ' g' : (totals.total / 454).toFixed(2) + ' lbs'})</div>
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
              <div className="text-xs text-gray-500">({coc.manifest_weight_unit === 'lb' ? (variance * 454).toFixed(2) + ' g' : (variance / 454).toFixed(2) + ' lbs'})</div>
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
            {loading ? 'Saving...' : 'Complete Bucking'}
          </button>
        </div>
      </form>
    </div>
  );
}
