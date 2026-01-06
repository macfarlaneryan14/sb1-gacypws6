import { useState, useEffect, useRef } from 'react';
import { useSupabase } from '../../lib/supabase';
import { Save, Scale, Plus, Trash2, Clock } from 'lucide-react';
import type { COC, DryingOutTote } from '../../types';
import { getIntakeWeight, formatTimestamp } from '../../lib/stageUtils';
import { checkAndAlertVariance } from '../../lib/varianceAlert';
import WeightInput from '../WeightInput';

interface DryingOutStageProps {
  coc: COC;
  onComplete: () => void;
}

interface Tote {
  id?: string;
  tote_number: number;
  weight: string;
  floor_waste: string;
}

export default function DryingOutStage({ coc, onComplete }: DryingOutStageProps) {
  const supabase = useSupabase();
  const [totes, setTotes] = useState<Tote[]>([]);
  const [recordedBy, setRecordedBy] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [loadingTotes, setLoadingTotes] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [intakeWeight, setIntakeWeight] = useState<number>(0);
  const [loadingIntakeWeight, setLoadingIntakeWeight] = useState(true);
  const [completedAt, setCompletedAt] = useState<string | null>(null);
  const [weightUnit, setWeightUnit] = useState<'g' | 'lbs'>('g');
  const [focusToteIndex, setFocusToteIndex] = useState<number | null>(null);
  const toteRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const init = async () => {
      await loadCurrentUser();
      await loadExistingTotes();
      await loadIntakeWeight();
    };
    init();
  }, [coc.id]);

  const loadIntakeWeight = async () => {
    try {
      const weight = await getIntakeWeight(coc.id);
      setIntakeWeight(weight);
    } catch (err) {
      console.error('Error loading intake weight:', err);
    } finally {
      setLoadingIntakeWeight(false);
    }
  };

  const loadCurrentUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user?.email) {
      const username = user.email.split('@')[0];
      setRecordedBy(username);
    }
  };

  const loadExistingTotes = async () => {
    try {
      const { data, error } = await supabase
        .from('drying_out_totes')
        .select('*')
        .eq('coc_id', coc.id)
        .order('tote_number');

      if (error) throw error;

      if (data && data.length > 0) {
        setTotes(data.map(item => {
          // Data is stored in grams, convert to display unit
          const weightInDisplayUnit = weightUnit === 'lbs' ? item.weight / 454 : item.weight;
          const floorWasteInDisplayUnit = weightUnit === 'lbs' ? (item.floor_waste || 0) / 454 : (item.floor_waste || 0);

          return {
            id: item.id,
            tote_number: item.tote_number,
            weight: weightInDisplayUnit.toFixed(2),
            floor_waste: floorWasteInDisplayUnit.toFixed(2)
          };
        }));
        if (data.length > 0 && data[0].recorded_by) {
          setRecordedBy(data[0].recorded_by);
        }
        setCompletedAt(data[0].recorded_at);
      } else {
        setTotes([{
          tote_number: 1,
          weight: '',
          floor_waste: ''
        }]);
      }
    } catch (err: any) {
      console.error('Error loading totes:', err);
      setTotes([{
        tote_number: 1,
        weight: '',
        floor_waste: ''
      }]);
    } finally {
      setLoadingTotes(false);
    }
  };

  const addTote = () => {
    const nextToteNumber = Math.max(...totes.map(t => t.tote_number), 0) + 1;
    setTotes([...totes, {
      tote_number: nextToteNumber,
      weight: '',
      floor_waste: ''
    }]);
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

  const updateTote = (index: number, field: keyof Tote, value: string) => {
    const updated = [...totes];
    updated[index] = { ...updated[index], [field]: value };
    setTotes(updated);
  };

  const handleUnitChange = (newUnit: 'g' | 'lbs') => {
    const conversionFactor = newUnit === 'lbs' ? 1 / 454 : 454;
    const updated = totes.map(tote => ({
      ...tote,
      weight: tote.weight ? (parseFloat(tote.weight) * conversionFactor).toFixed(2) : '',
      floor_waste: tote.floor_waste ? (parseFloat(tote.floor_waste) * conversionFactor).toFixed(2) : '',
    }));
    setTotes(updated);
    setWeightUnit(newUnit);
  };

  const calculateTotalWeight = () => {
    return totes.reduce((sum, tote) => sum + (parseFloat(tote.weight) || 0) + (parseFloat(tote.floor_waste) || 0), 0);
  };

  const calculateTotalWeightInGrams = () => {
    const totalInDisplayUnit = calculateTotalWeight();
    return weightUnit === 'lbs' ? totalInDisplayUnit * 454 : totalInDisplayUnit;
  };

  const calculateVariance = () => {
    return calculateTotalWeightInGrams() - intakeWeight;
  };

  const handleSave = async (complete: boolean) => {
    setLoading(true);
    setError(null);

    try {
      const validTotes = totes.filter(t => t.weight || t.floor_waste);

      if (validTotes.length === 0) {
        throw new Error('Please add at least one tote with weight or floor waste');
      }

      if (!recordedBy.trim()) {
        throw new Error('Please enter who recorded this data');
      }

      const totalWeight = calculateTotalWeight();
      if (totalWeight === 0) {
        throw new Error('Total weight must be greater than 0');
      }

      const validToteIds = validTotes.filter(t => t.id).map(t => t.id);
      const { data: existingTotes } = await supabase
        .from('drying_out_totes')
        .select('id')
        .eq('coc_id', coc.id);

      if (existingTotes) {
        const totesToDelete = existingTotes
          .filter(existing => !validToteIds.includes(existing.id))
          .map(t => t.id);

        if (totesToDelete.length > 0) {
          const { error: deleteError } = await supabase
            .from('drying_out_totes')
            .delete()
            .in('id', totesToDelete);

          if (deleteError) throw deleteError;
        }
      }

      for (const tote of validTotes) {
        const weight = parseFloat(tote.weight);
        const floorWaste = parseFloat(tote.floor_waste) || 0;

        // Convert to grams if currently in lbs
        const weightInGrams = weightUnit === 'lbs' ? weight * 454 : weight;
        const floorWasteInGrams = weightUnit === 'lbs' ? floorWaste * 454 : floorWaste;

        if (tote.id) {
          const { error: updateError } = await supabase
            .from('drying_out_totes')
            .update({
              weight: weightInGrams,
              floor_waste: floorWasteInGrams,
              recorded_by: recordedBy,
            })
            .eq('id', tote.id);

          if (updateError) throw updateError;
        } else {
          const { error: insertError } = await supabase.from('drying_out_totes').insert({
            coc_id: coc.id,
            tote_number: tote.tote_number,
            weight: weightInGrams,
            floor_waste: floorWasteInGrams,
            recorded_by: recordedBy,
          });

          if (insertError) throw insertError;
        }
      }

      if (complete && coc.current_stage === 'drying_out') {
        const totalWeightInGrams = calculateTotalWeightInGrams();

        await checkAndAlertVariance({
          cocId: coc.id,
          currentStage: 'drying_out',
          previousWeight: intakeWeight,
          currentWeight: totalWeightInGrams,
          weightUnit: coc.manifest_weight_unit || 'g',
        });

        const services = coc.services || ['drying', 'bucking', 'hand_trim'];
        let nextStage = 'final_audit';

        if (services.includes('bucking')) {
          nextStage = 'bucking';
        } else if (services.includes('machine_trim')) {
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

  if (loadingTotes || loadingIntakeWeight) {
    return (
      <div className="bg-white rounded-xl shadow-md p-8">
        <div className="text-center text-gray-600">Loading...</div>
      </div>
    );
  }

  const totalWeight = calculateTotalWeight();
  const variance = calculateVariance();
  const variancePercentage = intakeWeight > 0 ? ((variance / intakeWeight) * 100).toFixed(2) : '0';

  return (
    <div className="bg-white rounded-xl shadow-md p-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center">
          <Scale className="w-8 h-8 text-rose-800 mr-3" />
          <h3 className="text-2xl font-bold text-gray-900">Drying Out</h3>
        </div>
        {completedAt && (
          <div className="flex items-center text-sm text-gray-600">
            <Clock className="w-4 h-4 mr-1" />
            <span>Completed: {formatTimestamp(completedAt)}</span>
          </div>
        )}
      </div>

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
          <div className="text-sm font-medium text-slate-900 mb-1">Input from Intake Stage</div>
          <div className="text-2xl font-bold text-slate-800">
            {(weightUnit === 'lbs' ? intakeWeight / 454 : intakeWeight).toFixed(2)} {weightUnit}
          </div>
          <div className="text-sm text-slate-700 mt-1">
            ({weightUnit === 'lbs' ? intakeWeight.toFixed(2) + ' g' : (intakeWeight / 454).toFixed(2) + ' lbs'})
          </div>
        </div>

        {totalWeight > 0 && (
          <div className="bg-rose-50 border border-orange-200 rounded-lg p-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-sm text-gray-600">Total Weight After Drying:</span>
                <div className="text-2xl font-bold text-rose-800">
                  {totalWeight.toFixed(2)} {weightUnit}
                </div>
              </div>
              <div>
                <span className="text-sm text-gray-600">Water Weight:</span>
                <div
                  className={`text-2xl font-bold ${
                    variance < 0 ? 'text-blue-600' : variance > 0 ? 'text-red-600' : 'text-gray-900'
                  }`}
                >
                  {Math.abs(variance).toFixed(2)} g ({Math.abs(parseFloat(variancePercentage))}%)
                </div>
              </div>
            </div>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-4">
            <label className="block text-sm font-medium text-gray-700">
              Totes ({totes.length})
            </label>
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
              <div key={index} className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-lg font-semibold text-gray-900">
                    Tote #{tote.tote_number}
                  </h4>
                  {totes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeTote(index)}
                      className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <WeightInput
                    ref={(el) => toteRefs.current[index] = el}
                    label="Weight"
                    value={tote.weight}
                    onChange={(value) => updateTote(index, 'weight', value)}
                    unit={weightUnit}
                    onUnitChange={handleUnitChange}
                    required
                  />

                  <WeightInput
                    label="Floor Waste"
                    value={tote.floor_waste}
                    onChange={(value) => updateTote(index, 'floor_waste', value)}
                    unit={weightUnit}
                    onUnitChange={handleUnitChange}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Recorded By *
          </label>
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
            {loading ? 'Saving...' : 'Complete Drying Out'}
          </button>
        </div>
      </form>
    </div>
  );
}
