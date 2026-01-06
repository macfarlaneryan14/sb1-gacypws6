import { useState, useEffect } from 'react';
import { useSupabase } from '../lib/supabase';
import { X, ChevronUp, ChevronDown, Package, Users } from 'lucide-react';
import type { COC, WorkOrder } from '../types';
import {
  calculateBuckingTime,
  calculateMachineTrimTime,
  calculateHandTrimTime,
  calculateBaggingTime,
  calculateStaffingNeeds,
} from '../lib/productionQueue';

interface WorkOrderWithCOC extends WorkOrder {
  cocs: COC[];
}

interface StageDetailViewProps {
  stageName: string;
  stageKey: string;
  onClose: () => void;
}

interface COCWithWorkOrder extends COC {
  workOrderName: string;
  workOrderId: string;
  workOrderFacility: string;
}

export default function StageDetailView({ stageName, stageKey, onClose }: StageDetailViewProps) {
  const supabase = useSupabase();
  const [cocs, setCocs] = useState<COCWithWorkOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStageCOCs();
  }, [stageKey]);

  async function loadStageCOCs() {
    try {
      setLoading(true);

      const { data: orders, error: ordersError } = await supabase
        .from('work_orders')
        .select(`
          id,
          name,
          facility,
          priority,
          due_date,
          manifests (
            cocs (
              id,
              package_tag,
              strain_name,
              label_code,
              manifest_weight,
              manifest_weight_unit,
              created_at,
              current_stage,
              completed,
              services,
              priority
            )
          )
        `);

      if (ordersError) throw ordersError;

      const allCOCs: COCWithWorkOrder[] = [];

      orders?.forEach((order: any) => {
        order.manifests?.forEach((manifest: any) => {
          manifest.cocs?.forEach((coc: COC) => {
            if (coc.completed) return;

            const services = coc.services || [];
            const currentStage = coc.current_stage;
            let matchesStage = false;

            switch (stageKey) {
              case 'drying':
                matchesStage = currentStage === 'drying_out';
                break;
              case 'bucking':
                matchesStage = currentStage === 'bucking' && services.includes('bucking');
                break;
              case 'machine_trim':
                matchesStage = (currentStage === 'machine_trim' || currentStage === 'machine_trim_out') &&
                             services.includes('machine_trim');
                break;
              case 'hand_trim':
                matchesStage = (currentStage === 'trimming' || currentStage === 'trimming_out') &&
                             services.includes('hand_trim');
                break;
              case 'bagging':
                matchesStage = currentStage === 'bagging_in' && services.includes('bagging');
                break;
              case 'final_audit':
                matchesStage = currentStage === 'final_audit';
                break;
            }

            if (matchesStage) {
              allCOCs.push({
                ...coc,
                workOrderName: order.name,
                workOrderId: order.id,
                workOrderFacility: order.facility,
              });
            }
          });
        });
      });

      allCOCs.sort((a, b) => {
        const woA = orders?.find((o: any) => o.id === a.workOrderId);
        const woB = orders?.find((o: any) => o.id === b.workOrderId);

        if (woA?.priority !== null && woB?.priority !== null) {
          if (woA.priority !== woB.priority) return woA.priority - woB.priority;
        }
        if (woA?.priority !== null) return -1;
        if (woB?.priority !== null) return 1;

        if (a.priority !== null && b.priority !== null) {
          if (a.priority !== b.priority) return a.priority - b.priority;
        }
        if (a.priority !== null) return -1;
        if (b.priority !== null) return 1;

        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      });

      setCocs(allCOCs);
    } catch (err) {
      console.error('Error loading stage COCs:', err);
    } finally {
      setLoading(false);
    }
  }

  async function moveCOC(cocId: string, direction: 'up' | 'down') {
    const currentIndex = cocs.findIndex(c => c.id === cocId);
    if (currentIndex === -1) return;

    const newIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (newIndex < 0 || newIndex >= cocs.length) return;

    const reorderedCocs = [...cocs];
    const [movedItem] = reorderedCocs.splice(currentIndex, 1);
    reorderedCocs.splice(newIndex, 0, movedItem);

    const updates = reorderedCocs.map((coc, index) => ({
      id: coc.id,
      priority: index + 1
    }));

    try {
      for (const update of updates) {
        await supabase
          .from('cocs')
          .update({ priority: update.priority })
          .eq('id', update.id);
      }

      await loadStageCOCs();
    } catch (err) {
      console.error('Error updating COC priorities:', err);
    }
  }

  function getWeightInGrams(coc: COCWithWorkOrder): number {
    return coc.manifest_weight_unit === 'lb'
      ? coc.manifest_weight * 454
      : coc.manifest_weight;
  }

  function calculateTotalWeight(): number {
    return cocs.reduce((sum, coc) => sum + getWeightInGrams(coc), 0);
  }

  function calculateTotalHours(): number {
    let totalHours = 0;

    cocs.forEach(coc => {
      const weightGrams = getWeightInGrams(coc);

      switch (stageKey) {
        case 'bucking':
          totalHours += calculateBuckingTime(weightGrams);
          break;
        case 'machine_trim':
          totalHours += calculateMachineTrimTime(weightGrams);
          break;
        case 'hand_trim':
          const wasMachineTrimmed = coc.services?.includes('machine_trim') || false;
          totalHours += calculateHandTrimTime(weightGrams, wasMachineTrimmed);
          break;
        case 'bagging':
          totalHours += calculateBaggingTime(weightGrams);
          break;
        case 'final_audit':
          totalHours += (weightGrams / 454) * 20 / 3600;
          break;
      }
    });

    return totalHours;
  }

  function getEmployeesNeeded(): number {
    const totalHours = calculateTotalHours();
    return calculateStaffingNeeds(totalHours, 8);
  }

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-8 max-w-5xl w-full max-h-[90vh] overflow-hidden">
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-rose-600"></div>
          </div>
        </div>
      </div>
    );
  }

  const totalWeight = calculateTotalWeight();
  const totalHours = calculateTotalHours();
  const employeesNeeded = getEmployeesNeeded();

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="bg-gradient-to-r from-rose-600 to-pink-600 text-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">{stageName} Stage Details</h2>
              <p className="text-rose-100 mt-1">{cocs.length} strain{cocs.length !== 1 ? 's' : ''} in queue</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        <div className="bg-gray-50 border-b border-gray-200 p-4">
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white rounded-lg p-4 border border-gray-200">
              <div className="flex items-center gap-2 text-gray-600 mb-1">
                <Package className="w-4 h-4" />
                <span className="text-sm font-medium">Total Weight</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{(totalWeight / 454).toFixed(1)} lbs</p>
              <p className="text-xs text-gray-500 mt-1">{totalWeight.toFixed(0)} g</p>
            </div>

            <div className="bg-white rounded-lg p-4 border border-gray-200">
              <div className="flex items-center gap-2 text-gray-600 mb-1">
                <Users className="w-4 h-4" />
                <span className="text-sm font-medium">Staff Needed</span>
              </div>
              <p className="text-2xl font-bold text-rose-600">{employeesNeeded}</p>
              <p className="text-xs text-gray-500 mt-1">employees</p>
            </div>

            <div className="bg-white rounded-lg p-4 border border-gray-200">
              <div className="flex items-center gap-2 text-gray-600 mb-1">
                <Package className="w-4 h-4" />
                <span className="text-sm font-medium">Total Hours</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{totalHours.toFixed(1)}</p>
              <p className="text-xs text-gray-500 mt-1">estimated hours</p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {cocs.length === 0 ? (
            <div className="text-center py-12">
              <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No strains in this stage</p>
            </div>
          ) : (
            <div className="space-y-2">
              {cocs.map((coc, index) => {
                const weightGrams = getWeightInGrams(coc);
                const weightLbs = weightGrams / 454;

                return (
                  <div
                    key={coc.id}
                    className="bg-white border border-gray-200 rounded-lg p-4 hover:border-rose-300 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-2">
                          <span className="flex-shrink-0 w-8 h-8 bg-rose-100 text-rose-700 rounded-full flex items-center justify-center text-sm font-bold">
                            {index + 1}
                          </span>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-gray-900 truncate">
                              {coc.label_code || coc.strain_name}
                            </h3>
                            <p className="text-sm text-gray-600 truncate">
                              {coc.workOrderName} • {coc.workOrderFacility}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-3 text-sm">
                          <span className="text-gray-600">
                            <span className="font-medium">Weight:</span> {weightLbs.toFixed(2)} lbs ({weightGrams.toFixed(0)} g)
                          </span>
                          {coc.package_tag && (
                            <span className="text-gray-600">
                              <span className="font-medium">Tag:</span> {coc.package_tag}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1 flex-shrink-0">
                        <button
                          onClick={() => moveCOC(coc.id, 'up')}
                          disabled={index === 0}
                          className="p-2 rounded hover:bg-rose-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                          title="Move up in queue"
                        >
                          <ChevronUp className="w-5 h-5 text-gray-700" />
                        </button>
                        <button
                          onClick={() => moveCOC(coc.id, 'down')}
                          disabled={index === cocs.length - 1}
                          className="p-2 rounded hover:bg-rose-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                          title="Move down in queue"
                        >
                          <ChevronDown className="w-5 h-5 text-gray-700" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
