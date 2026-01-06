import { useState, useEffect, useRef } from 'react';
import { useSupabase } from '../../lib/supabase';
import { Save, Scale, Plus, Trash2, Clock } from 'lucide-react';
import WeightInput from '../WeightInput';
import StageSuccessModal from '../StageSuccessModal';
import type { COC, IntakeWeight } from '../../types';
import { lbsToGrams, formatTimestamp } from '../../lib/stageUtils';

interface IntakeStageProps {
  coc: COC;
  intakeData: IntakeWeight[];
  onComplete: () => void;
  onBackToDashboard?: () => void;
}

interface Tote {
  id?: string;
  tote_number: number;
  actual_weight: string;
  floor_waste?: string;
  recorded_by: string;
  actual_weight_grams?: number;
  floor_waste_grams?: number;
}

export default function IntakeStage({ coc, intakeData, onComplete, onBackToDashboard }: IntakeStageProps) {
  const supabase = useSupabase();
  const [totes, setTotes] = useState<Tote[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingTotes, setLoadingTotes] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<string>('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [completedAt, setCompletedAt] = useState<string | null>(null);
  const [weightUnit, setWeightUnit] = useState<'g' | 'lbs'>('g');
  const [focusToteIndex, setFocusToteIndex] = useState<number | null>(null);
  const toteRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const init = async () => {
      await loadCurrentUser();
      await loadExistingTotes();
    };
    init();
  }, [coc.id]);

  const loadCurrentUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user?.email) {
      const username = user.email.split('@')[0];
      setCurrentUser(username);
    }
  };

  const loadExistingTotes = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const username = user?.email ? user.email.split('@')[0] : '';

      const { data, error } = await supabase
        .from('intake_weights')
        .select('*')
        .eq('coc_id', coc.id)
        .order('tote_number');

      if (error) throw error;

      if (data && data.length > 0) {
        setTotes(data.map(item => {
          const weightInDisplayUnit = weightUnit === 'lbs' ? item.actual_weight / 454 : item.actual_weight;
          const floorWasteInDisplayUnit = weightUnit === 'lbs' ? (item.floor_waste || 0) / 454 : (item.floor_waste || 0);
          return {
            id: item.id,
            tote_number: item.tote_number,
            actual_weight: weightInDisplayUnit.toFixed(2),
            floor_waste: floorWasteInDisplayUnit.toFixed(2),
            recorded_by: item.recorded_by,
            actual_weight_grams: item.actual_weight,
            floor_waste_grams: item.floor_waste || 0
          };
        }));
        setCompletedAt(data[0].recorded_at);
      } else {
        setTotes([{
          tote_number: 1,
          actual_weight: '',
          floor_waste: '',
          recorded_by: username
        }]);
      }
    } catch (err: any) {
      console.error('Error loading totes:', err);
      const { data: { user } } = await supabase.auth.getUser();
      const username = user?.email ? user.email.split('@')[0] : '';
      setTotes([{
        tote_number: 1,
        actual_weight: '',
        floor_waste: '',
        recorded_by: username
      }]);
    } finally {
      setLoadingTotes(false);
    }
  };

  const addTote = () => {
    const nextToteNumber = Math.max(...totes.map(t => t.tote_number), 0) + 1;
    setTotes([...totes, {
      tote_number: nextToteNumber,
      actual_weight: '',
      floor_waste: '',
      recorded_by: currentUser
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
    const tote = { ...updated[index], [field]: value };

    if (field === 'actual_weight' && value) {
      tote.actual_weight_grams = weightUnit === 'lbs'
        ? parseFloat(value) * 454
        : parseFloat(value);
    }

    if (field === 'floor_waste' && value) {
      tote.floor_waste_grams = weightUnit === 'lbs'
        ? parseFloat(value) * 454
        : parseFloat(value);
    }

    updated[index] = tote;
    setTotes(updated);
  };

  const handleUnitChange = (newUnit: 'g' | 'lbs') => {
    const updated = totes.map(tote => {
      let weightGrams = tote.actual_weight_grams;
      let floorWasteGrams = tote.floor_waste_grams;

      if (weightGrams === undefined && tote.actual_weight) {
        weightGrams = weightUnit === 'lbs'
          ? parseFloat(tote.actual_weight) * 454
          : parseFloat(tote.actual_weight);
      }

      if (floorWasteGrams === undefined && tote.floor_waste) {
        floorWasteGrams = weightUnit === 'lbs'
          ? parseFloat(tote.floor_waste) * 454
          : parseFloat(tote.floor_waste);
      }

      const displayWeight = newUnit === 'lbs'
        ? (weightGrams || 0) / 454
        : (weightGrams || 0);
      const displayFloorWaste = newUnit === 'lbs'
        ? (floorWasteGrams || 0) / 454
        : (floorWasteGrams || 0);

      return {
        ...tote,
        actual_weight: weightGrams ? displayWeight.toFixed(2) : '',
        floor_waste: floorWasteGrams ? displayFloorWaste.toFixed(2) : '',
        actual_weight_grams: weightGrams,
        floor_waste_grams: floorWasteGrams
      };
    });
    setTotes(updated);
    setWeightUnit(newUnit);
  };

  const gramsToLbs = (grams: number) => grams / 454;
  const lbsToGrams = (lbs: number) => lbs * 454;

  const convertToManifestUnit = (weight: number, fromUnit: 'g' | 'lbs') => {
    const manifestUnit = coc.manifest_weight_unit || 'g';
    if (fromUnit === manifestUnit) return weight;
    if (fromUnit === 'g' && manifestUnit === 'lb') return gramsToLbs(weight);
    if (fromUnit === 'lbs' && manifestUnit === 'lb') return weight;
    if (fromUnit === 'lbs' && manifestUnit === 'g') return lbsToGrams(weight);
    return weight;
  };

  const calculateTotalWeight = () => {
    const total = totes.reduce((sum, tote) => sum + (parseFloat(tote.actual_weight) || 0), 0);
    return convertToManifestUnit(total, weightUnit);
  };

  const calculateTotalVariance = () => {
    const totalWeight = calculateTotalWeight();
    return totalWeight - coc.manifest_weight;
  };

  const handleSave = async (complete: boolean) => {
    setLoading(true);
    setError(null);

    try {
      const validTotes = totes.filter(t => t.actual_weight && t.recorded_by);

      if (validTotes.length === 0) {
        throw new Error('Please add at least one tote with weight and recorded by name');
      }

      const totalWeight = calculateTotalWeight();
      if (totalWeight === 0) {
        throw new Error('Total weight must be greater than 0');
      }

      const validToteIds = validTotes.filter(t => t.id).map(t => t.id);
      const { data: existingTotes } = await supabase
        .from('intake_weights')
        .select('id')
        .eq('coc_id', coc.id);

      if (existingTotes) {
        const totesToDelete = existingTotes
          .filter(existing => !validToteIds.includes(existing.id))
          .map(t => t.id);

        if (totesToDelete.length > 0) {
          const { error: deleteError } = await supabase
            .from('intake_weights')
            .delete()
            .in('id', totesToDelete);

          if (deleteError) throw deleteError;
        }
      }

      for (const tote of validTotes) {
        const weight = parseFloat(tote.actual_weight);
        const weightInGrams = tote.actual_weight_grams || (weightUnit === 'lbs' ? lbsToGrams(weight) : weight);
        const toteVariance = (weight / totalWeight) * calculateTotalVariance();
        const varianceInGrams = weightUnit === 'lbs' ? lbsToGrams(toteVariance) : toteVariance;

        const floorWasteInGrams = tote.floor_waste_grams || (weightUnit === 'lbs'
          ? lbsToGrams(parseFloat(tote.floor_waste || '0'))
          : parseFloat(tote.floor_waste || '0'));

        if (tote.id) {
          const { error: updateError } = await supabase
            .from('intake_weights')
            .update({
              actual_weight: weightInGrams,
              floor_waste: floorWasteInGrams,
              variance: varianceInGrams,
              recorded_by: tote.recorded_by,
            })
            .eq('id', tote.id);

          if (updateError) throw updateError;
        } else {
          const { error: insertError } = await supabase.from('intake_weights').insert({
            coc_id: coc.id,
            tote_number: tote.tote_number,
            actual_weight: weightInGrams,
            floor_waste: floorWasteInGrams,
            variance: varianceInGrams,
            recorded_by: tote.recorded_by,
          });

          if (insertError) throw insertError;
        }
      }

      if (complete && coc.current_stage === 'intake') {
        const services = coc.services || ['drying', 'bucking', 'hand_trim'];
        let nextStage = 'final_audit';

        if (services.includes('drying')) {
          nextStage = 'drying_out';
        } else if (services.includes('bucking')) {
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

      if (complete) {
        setShowSuccessModal(true);
      } else {
        onComplete();
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleContinue = () => {
    setShowSuccessModal(false);
    onComplete();
  };

  const handleBackToDashboard = () => {
    setShowSuccessModal(false);
    if (onBackToDashboard) {
      onBackToDashboard();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
  };

  if (loadingTotes) {
    return (
      <div className="bg-white rounded-xl shadow-md p-8">
        <div className="text-center text-gray-600">Loading totes...</div>
      </div>
    );
  }

  const totalWeight = calculateTotalWeight();
  const totalVariance = calculateTotalVariance();
  const variancePercentage = coc.manifest_weight > 0
    ? ((totalVariance / coc.manifest_weight) * 100).toFixed(2)
    : '0';

  return (
    <div className="bg-white rounded-xl shadow-md p-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center">
          <Scale className="w-8 h-8 text-rose-800 mr-3" />
          <h3 className="text-2xl font-bold text-gray-900">Intake Weight Verification</h3>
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
        <div className="sticky top-0 z-10 bg-white shadow-md rounded-lg p-6 mb-6">
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Manifest Weight
            </label>
            <div className="text-3xl font-bold text-gray-900">
              {coc.manifest_weight.toFixed(2)} {coc.manifest_weight_unit || 'g'}
            </div>
          </div>

          {totalWeight > 0 && (
            <div className="pt-4 border-t border-gray-200">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <span className="text-sm text-gray-600">Total Actual Weight:</span>
                  <div className="text-2xl font-bold text-rose-800">
                    {totalWeight.toFixed(2)} {coc.manifest_weight_unit || 'g'}
                  </div>
                </div>
                <div>
                  <span className="text-sm text-gray-600">Variance:</span>
                  <div
                    className={`text-2xl font-bold ${
                      totalVariance > 0
                        ? 'text-slate-700'
                        : totalVariance < 0
                        ? 'text-red-600'
                        : 'text-gray-900'
                    }`}
                  >
                    {totalVariance > 0 ? '+' : ''}
                    {totalVariance.toFixed(2)} {coc.manifest_weight_unit || 'g'}
                  </div>
                </div>
                <div>
                  <span className="text-sm text-gray-600">Variance %:</span>
                  <div
                    className={`text-2xl font-bold ${
                      Math.abs(parseFloat(variancePercentage)) > 5
                        ? 'text-red-600'
                        : 'text-gray-900'
                    }`}
                  >
                    {parseFloat(variancePercentage) > 0 ? '+' : ''}
                    {variancePercentage}%
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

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

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <WeightInput
                    ref={(el) => toteRefs.current[index] = el}
                    label="Weight"
                    value={tote.actual_weight}
                    onChange={(value) => updateTote(index, 'actual_weight', value)}
                    unit={weightUnit}
                    onUnitChange={handleUnitChange}
                    required
                  />

                  <WeightInput
                    label="Floor Waste"
                    value={tote.floor_waste || ''}
                    onChange={(value) => updateTote(index, 'floor_waste', value)}
                    unit={weightUnit}
                    onUnitChange={handleUnitChange}
                    required={false}
                  />

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Recorded By *
                    </label>
                    <input
                      type="text"
                      value={tote.recorded_by}
                      onChange={(e) => updateTote(index, 'recorded_by', e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                      placeholder="Your name"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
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
            {loading ? 'Saving...' : 'Complete Intake'}
          </button>
        </div>
      </form>

      {showSuccessModal && (
        <StageSuccessModal
          stageName="intake"
          onContinue={handleContinue}
          onBackToDashboard={handleBackToDashboard}
        />
      )}
    </div>
  );
}
