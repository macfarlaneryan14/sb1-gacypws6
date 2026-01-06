import { useState, useEffect } from 'react';
import { useSupabase } from '../lib/supabase';
import { ArrowLeft, CheckCircle, Circle, Settings, ChevronRight } from 'lucide-react';
import ServiceSelector from './ServiceSelector';
import IntakeStage from './stages/IntakeStage';
import DryingOutStage from './stages/DryingOutStage';
import BuckingStage from './stages/BuckingStage';
import MachineTrimStage from './stages/MachineTrimStage';
import MachineTrimOutStage from './stages/MachineTrimOutStage';
import TrimmingStage from './stages/TrimmingStage';
import TrimmingOutStage from './stages/TrimmingOutStage';
import BaggingInStage from './stages/BaggingInStage';
import FinalAuditStage from './stages/FinalAuditStage';
import type { COC, IntakeWeight, DryingOutTote, BuckingTote, MachineTrimTote, MachineTrimOutTote, TrimmingTote, TrimmingOutTote, BaggingInTote, FinalAudit, Service } from '../types';

interface COCWorkflowProps {
  coc: COC;
  workOrderName: string;
  workOrderId: string;
  onBack: () => void;
  onBackToWorkOrder: () => void;
}

export default function COCWorkflow({ coc, workOrderName, workOrderId, onBack, onBackToWorkOrder }: COCWorkflowProps) {
  const supabase = useSupabase();
  const [currentCOC, setCurrentCOC] = useState(coc);
  const [intakeData, setIntakeData] = useState<IntakeWeight[]>([]);
  const [dryingOutTotes, setDryingOutTotes] = useState<DryingOutTote[]>([]);
  const [buckingTotes, setBuckingTotes] = useState<BuckingTote[]>([]);
  const [machineTrimTotes, setMachineTrimTotes] = useState<MachineTrimTote[]>([]);
  const [machineTrimOutTotes, setMachineTrimOutTotes] = useState<MachineTrimOutTote[]>([]);
  const [trimmingTotes, setTrimmingTotes] = useState<TrimmingTote[]>([]);
  const [trimmingOutTotes, setTrimmingOutTotes] = useState<TrimmingOutTote[]>([]);
  const [baggingInTotes, setBaggingInTotes] = useState<BaggingInTote[]>([]);
  const [finalAuditData, setFinalAuditData] = useState<FinalAudit | null>(null);
  const [isEditingServices, setIsEditingServices] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!coc || !coc.id) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-red-900 mb-2">Error Loading COC</h3>
        <p className="text-red-700">The selected COC data is invalid or missing.</p>
        <button
          onClick={onBack}
          className="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  useEffect(() => {
    fetchStageData();
  }, [currentCOC.id]);

  const fetchStageData = async () => {
    try {
      setError(null);
      const { data: intake, error: intakeError } = await supabase
        .from('intake_weights')
        .select('*')
        .eq('coc_id', currentCOC.id)
        .order('tote_number');

      if (intakeError) throw intakeError;
      setIntakeData(intake || []);

    const { data: dryingOut } = await supabase
      .from('drying_out_totes')
      .select('*')
      .eq('coc_id', currentCOC.id)
      .order('tote_number');
    setDryingOutTotes(dryingOut || []);

    const { data: bucking } = await supabase
      .from('bucking_totes')
      .select('*')
      .eq('coc_id', currentCOC.id)
      .order('tote_number');
    setBuckingTotes(bucking || []);

    const { data: machineTrim } = await supabase
      .from('machine_trim_totes')
      .select('*')
      .eq('coc_id', currentCOC.id)
      .order('tote_number');
    setMachineTrimTotes(machineTrim || []);

    const { data: machineTrimOut } = await supabase
      .from('machine_trim_out_totes')
      .select('*')
      .eq('coc_id', currentCOC.id)
      .order('tote_number');
    setMachineTrimOutTotes(machineTrimOut || []);

    const { data: trimming } = await supabase
      .from('trimming_totes')
      .select('*')
      .eq('coc_id', currentCOC.id)
      .order('tote_number');
    setTrimmingTotes(trimming || []);

    const { data: trimmingOut } = await supabase
      .from('trimming_out_totes')
      .select('*')
      .eq('coc_id', currentCOC.id)
      .order('tote_number');
    setTrimmingOutTotes(trimmingOut || []);

    const { data: baggingIn } = await supabase
      .from('bagging_in_totes')
      .select('*')
      .eq('coc_id', currentCOC.id)
      .order('tote_number');
    setBaggingInTotes(baggingIn || []);

      const { data: audit } = await supabase
        .from('final_audit')
        .select('*')
        .eq('coc_id', currentCOC.id)
        .maybeSingle();
      setFinalAuditData(audit);
    } catch (err) {
      console.error('Error fetching stage data:', err);
      setError(err instanceof Error ? err.message : 'Failed to load COC data');
    }
  };

  const refreshCOC = async () => {
    const { data } = await supabase
      .from('cocs')
      .select('*')
      .eq('id', currentCOC.id)
      .single();
    if (data) setCurrentCOC(data);
    await fetchStageData();
  };

  const changeStage = async (newStage: string) => {
    const { error } = await supabase
      .from('cocs')
      .update({ current_stage: newStage })
      .eq('id', currentCOC.id);

    if (!error) {
      await refreshCOC();
    }
  };

  const updateServices = async (newServices: Service[]) => {
    const { error } = await supabase
      .from('cocs')
      .update({ services: newServices })
      .eq('id', currentCOC.id);

    if (!error) {
      await refreshCOC();
      setIsEditingServices(false);
    }
  };

  const getStagesForServices = (services: Service[]): string[] => {
    const stages: string[] = ['intake'];

    if (services.includes('drying')) {
      stages.push('drying_out');
    }

    if (services.includes('bucking')) {
      stages.push('bucking');
    }

    if (services.includes('machine_trim')) {
      stages.push('machine_trim');
      stages.push('machine_trim_out');
    }

    if (services.includes('hand_trim')) {
      stages.push('trimming');
      stages.push('trimming_out');
    }

    if (services.includes('hand_trim') || services.includes('machine_trim')) {
      stages.push('bagging_in');
    }

    stages.push('final_audit');

    return stages;
  };

  const getStageStatus = (stageKey: string, currentStage: string) => {
    const stageOrder = ['intake', 'drying_out', 'bucking', 'machine_trim', 'machine_trim_out', 'trimming', 'trimming_out', 'bagging_in', 'final_audit', 'completed'];
    const currentIndex = stageOrder.indexOf(currentStage);
    const checkIndex = stageOrder.indexOf(stageKey);

    // Check if stage has data
    const hasData =
      (stageKey === 'intake' && intakeData.length > 0) ||
      (stageKey === 'drying_out' && dryingOutTotes.length > 0) ||
      (stageKey === 'bucking' && buckingTotes.length > 0) ||
      (stageKey === 'machine_trim' && machineTrimTotes.length > 0) ||
      (stageKey === 'machine_trim_out' && machineTrimOutTotes.length > 0) ||
      (stageKey === 'trimming' && trimmingTotes.length > 0) ||
      (stageKey === 'trimming_out' && trimmingOutTotes.length > 0) ||
      (stageKey === 'bagging_in' && baggingInTotes.length > 0) ||
      (stageKey === 'final_audit' && !!finalAuditData);

    // If this is the current stage
    if (checkIndex === currentIndex) {
      return hasData ? 'in_progress' : 'incomplete';
    }

    // If this stage comes after current stage, it's incomplete
    if (checkIndex > currentIndex) {
      return 'incomplete';
    }

    // Stage is before current stage
    // If it has data, it's completed, otherwise incomplete
    return hasData ? 'completed' : 'incomplete';
  };

  const allStages = [
    { key: 'intake', label: 'Intake' },
    { key: 'drying_out', label: 'Drying Out' },
    { key: 'bucking', label: 'Bucking Out' },
    { key: 'machine_trim', label: 'Machine Trim In' },
    { key: 'machine_trim_out', label: 'Machine Trim Out' },
    { key: 'trimming', label: 'Hand Trim In' },
    { key: 'trimming_out', label: 'Hand Trim Out' },
    { key: 'bagging_in', label: 'Bagging In' },
    { key: 'final_audit', label: 'Final Audit' },
  ];

  const visibleStageKeys = getStagesForServices(currentCOC.services || ['drying', 'bucking', 'hand_trim']);
  const stages = allStages
    .filter(stage => visibleStageKeys.includes(stage.key))
    .map(stage => ({
      ...stage,
      status: getStageStatus(stage.key, currentCOC.current_stage)
    }));

  const currentStageIndex = stages.findIndex((s) => s.key === currentCOC.current_stage);

  return (
    <div className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-red-900 mb-1">Error Loading Data</h3>
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="mb-4">
          <nav className="flex items-center text-sm text-gray-600 mb-4">
            <button
              onClick={onBack}
              className="hover:text-rose-800 transition-colors font-medium"
            >
              Dashboard
            </button>
            <ChevronRight className="w-4 h-4 mx-2 text-gray-400" />
            <button
              onClick={onBackToWorkOrder}
              className="hover:text-rose-800 transition-colors font-medium"
            >
              {workOrderName}
            </button>
            <ChevronRight className="w-4 h-4 mx-2 text-gray-400" />
            <span className="text-gray-900 font-semibold">{currentCOC.strain_name}</span>
            {!currentCOC.completed && (
              <>
                <ChevronRight className="w-4 h-4 mx-2 text-gray-400" />
                <span className="text-rose-800 font-semibold">
                  {currentCOC.current_stage.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                </span>
              </>
            )}
          </nav>
        </div>

        <div className="mb-6">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h2 className="text-3xl font-bold text-gray-900 mb-2">{currentCOC.strain_name || 'Unknown Strain'}</h2>
              <div className="space-y-1">
                <p className="text-gray-600">
                  Manifest Weight: {currentCOC.manifest_weight ? currentCOC.manifest_weight.toFixed(2) : '0.00'} {currentCOC.manifest_weight_unit || 'g'}
                </p>
              </div>
            </div>
            {!currentCOC.completed && (
              <button
                onClick={() => setIsEditingServices(!isEditingServices)}
                className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
              >
                <Settings className="w-4 h-4" />
                {isEditingServices ? 'Cancel' : 'Change Services'}
              </button>
            )}
          </div>

          {isEditingServices && (
            <div className="mt-4 p-4 bg-gray-50 border border-gray-200 rounded-lg">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Update Processing Services</h3>
              <ServiceSelector
                selectedServices={currentCOC.services || ['drying', 'bucking', 'hand_trim']}
                onChange={updateServices}
              />
            </div>
          )}
        </div>

        <div className="flex items-center justify-between">
          {stages.map((stage, index) => (
            <div key={stage.key} className="flex items-center">
              <div className="flex flex-col items-center">
                <button
                  onClick={() => changeStage(stage.key)}
                  disabled={false}
                  className={`w-12 h-12 rounded-full flex items-center justify-center border-2 transition-all ${
                    stage.status === 'completed'
                      ? 'bg-rose-500 border-rose-500 hover:bg-rose-800'
                      : stage.status === 'in_progress'
                      ? 'bg-slate-500 border-slate-500 hover:bg-slate-700'
                      : index === currentStageIndex
                      ? 'bg-rose-800 border-rose-800'
                      : 'bg-gray-200 border-gray-300 hover:bg-gray-300 hover:border-gray-400'
                  }`}
                  title={`Go to ${stage.label}${stage.status === 'in_progress' ? ' (In Progress)' : stage.status === 'completed' ? ' (Completed - Click to Edit)' : ''}`}
                >
                  {stage.status === 'completed' ? (
                    <CheckCircle className="w-6 h-6 text-white" />
                  ) : stage.status === 'in_progress' ? (
                    <Circle className="w-6 h-6 text-white fill-current" />
                  ) : (
                    <span
                      className={`text-sm font-semibold ${
                        index === currentStageIndex ? 'text-white' : 'text-gray-600'
                      }`}
                    >
                      {index + 1}
                    </span>
                  )}
                </button>
                <span
                  className={`mt-2 text-xs font-medium ${
                    index === currentStageIndex ? 'text-rose-800' : 'text-gray-600'
                  }`}
                >
                  {stage.label}
                </span>
              </div>
              {index < stages.length - 1 && (
                <div
                  className={`w-16 h-0.5 mb-6 ${
                    stage.status === 'completed' ? 'bg-rose-500' : stage.status === 'in_progress' ? 'bg-slate-500' : 'bg-gray-300'
                  }`}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {currentCOC.current_stage === 'intake' && (
        <IntakeStage coc={currentCOC} intakeData={intakeData} onComplete={refreshCOC} onBackToDashboard={onBack} />
      )}

      {currentCOC.current_stage === 'drying_out' && (
        <DryingOutStage coc={currentCOC} onComplete={refreshCOC} />
      )}

      {currentCOC.current_stage === 'bucking' && (
        <BuckingStage
          coc={currentCOC}
          buckingTotes={buckingTotes}
          onComplete={refreshCOC}
        />
      )}

      {currentCOC.current_stage === 'machine_trim' && (
        <MachineTrimStage
          coc={currentCOC}
          machineTrimTotes={machineTrimTotes}
          onComplete={refreshCOC}
        />
      )}

      {currentCOC.current_stage === 'machine_trim_out' && (
        <MachineTrimOutStage
          coc={currentCOC}
          onComplete={refreshCOC}
        />
      )}

      {currentCOC.current_stage === 'trimming' && (
        <TrimmingStage
          coc={currentCOC}
          trimmingData={null}
          onComplete={refreshCOC}
        />
      )}

      {currentCOC.current_stage === 'trimming_out' && (
        <TrimmingOutStage
          coc={currentCOC}
          onComplete={refreshCOC}
        />
      )}

      {currentCOC.current_stage === 'bagging_in' && (
        <BaggingInStage
          coc={currentCOC}
          onComplete={refreshCOC}
        />
      )}

      {currentCOC.current_stage === 'final_audit' && (
        <FinalAuditStage
          coc={currentCOC}
          finalAuditData={finalAuditData}
          comparisonWeight={
            (currentCOC.services || []).includes('drying')
              ? dryingOutTotes.reduce((sum, t) => sum + t.weight + (t.floor_waste || 0), 0)
              : (intakeData.length > 0 ? intakeData.reduce((sum, t) => sum + t.actual_weight, 0) : (currentCOC.manifest_weight || 0))
          }
          comparisonLabel={(currentCOC.services || []).includes('drying') ? 'Drying Out' : 'Intake'}
          onComplete={refreshCOC}
        />
      )}

      {currentCOC.completed && (
        <div className="bg-rose-50 border border-orange-200 rounded-xl p-8 text-center">
          <CheckCircle className="w-16 h-16 text-rose-800 mx-auto mb-4" />
          <h3 className="text-2xl font-bold text-gray-900 mb-2">COC Completed</h3>
          <p className="text-gray-600">
            This Chain of Custody has been completed and all stages have been audited.
          </p>
        </div>
      )}

      {!currentCOC.completed &&
       currentCOC.current_stage !== 'intake' &&
       currentCOC.current_stage !== 'drying_out' &&
       currentCOC.current_stage !== 'bucking' &&
       currentCOC.current_stage !== 'machine_trim' &&
       currentCOC.current_stage !== 'machine_trim_out' &&
       currentCOC.current_stage !== 'trimming' &&
       currentCOC.current_stage !== 'trimming_out' &&
       currentCOC.current_stage !== 'bagging_in' &&
       currentCOC.current_stage !== 'final_audit' && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-8 text-center">
          <h3 className="text-xl font-bold text-gray-900 mb-4">Unknown Stage</h3>
          <p className="text-gray-700 mb-2">Current stage: <span className="font-mono font-semibold">{currentCOC.current_stage}</span></p>
          <p className="text-gray-600 text-sm">
            This stage is not recognized. Please check the COC configuration.
          </p>
        </div>
      )}
    </div>
  );
}
