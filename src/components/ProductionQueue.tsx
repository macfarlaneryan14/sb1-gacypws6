import { useState, useEffect } from 'react';
import { useSupabase } from '../lib/supabase';
import { useEnvironment } from '../lib/EnvironmentContext';
import {
  Package,
  Scissors,
  Cog,
  ClipboardCheck,
  Users,
  Wind,
  ChevronUp,
  ChevronDown,
  RefreshCw,
  Eye
} from 'lucide-react';
import type { WorkOrder, COC } from '../types';
import { calculateDryingDownDate, aggregateStaffingNeeds } from '../lib/productionQueue';
import StageDetailView from './StageDetailView';

interface WorkOrderWithCOC extends WorkOrder {
  cocs: COC[];
}

interface StageQueue {
  current: WorkOrderWithCOC[];
  next: WorkOrderWithCOC[];
  queued: WorkOrderWithCOC[];
}

export default function ProductionQueue() {
  const { environment, setEnvironment } = useEnvironment();
  const supabase = useSupabase();
  const [workOrders, setWorkOrders] = useState<WorkOrderWithCOC[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStage, setSelectedStage] = useState<{ name: string; key: string } | null>(null);

  useEffect(() => {
    loadProductionQueue();
  }, [environment]);

  function calculateEffectiveDueDate(order: WorkOrderWithCOC): Date {
    if (order.due_date) {
      return new Date(order.due_date);
    }

    const earliestCOC = order.cocs.reduce((earliest, coc) => {
      if (!earliest) return coc;
      return new Date(coc.created_at) < new Date(earliest.created_at) ? coc : earliest;
    }, order.cocs[0]);

    if (!earliestCOC) return new Date();

    const baseDate = new Date(earliestCOC.created_at);
    const services = earliestCOC.services || [];

    if (services.includes('drying')) {
      baseDate.setDate(baseDate.getDate() + 7);
    }

    return baseDate;
  }

  async function loadProductionQueue() {
    try {
      setLoading(true);
      setError(null);

      const { data: orders, error: ordersError } = await supabase
        .from('work_orders')
        .select(`
          *,
          manifests (
            cocs (
              id,
              package_tag,
              strain_name,
              manifest_weight,
              manifest_weight_unit,
              created_at,
              current_stage,
              completed,
              services
            )
          )
        `);

      if (ordersError) throw ordersError;

      const ordersWithCOCs = (orders || []).map(order => ({
        ...order,
        cocs: order.manifests?.flatMap((m: any) => m.cocs || []) || []
      }));

      const sortedOrders = ordersWithCOCs.sort((a, b) => {
        if (a.priority !== null && b.priority !== null) {
          return a.priority - b.priority;
        }
        if (a.priority !== null) return -1;
        if (b.priority !== null) return 1;

        const dateA = calculateEffectiveDueDate(a);
        const dateB = calculateEffectiveDueDate(b);
        return dateA.getTime() - dateB.getTime();
      });

      setWorkOrders(sortedOrders as WorkOrderWithCOC[]);
    } catch (err) {
      console.error('Error loading production queue:', err);
      setError(err instanceof Error ? err.message : 'Failed to load production queue');
    } finally {
      setLoading(false);
    }
  }

  async function moveWorkOrder(workOrderId: string, direction: 'up' | 'down') {
    const currentIndex = workOrders.findIndex(wo => wo.id === workOrderId);
    if (currentIndex === -1) return;

    const newIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (newIndex < 0 || newIndex >= workOrders.length) return;

    const reorderedOrders = [...workOrders];
    const [movedItem] = reorderedOrders.splice(currentIndex, 1);
    reorderedOrders.splice(newIndex, 0, movedItem);

    const updates = reorderedOrders.map((wo, index) => ({
      id: wo.id,
      priority: index + 1
    }));

    try {
      for (const update of updates) {
        await supabase
          .from('work_orders')
          .update({ priority: update.priority })
          .eq('id', update.id);
      }

      await loadProductionQueue();
    } catch (err) {
      console.error('Error updating priorities:', err);
    }
  }

  function organizeQueue(stage: string): StageQueue {
    const queue: StageQueue = { current: [], next: [], queued: [] };

    const relevantOrders = workOrders.filter(wo => {
      if (!wo.cocs || wo.cocs.length === 0) return false;

      return wo.cocs.some(coc => {
        if (coc.completed) return false;

        const services = coc.services || [];
        const currentStage = coc.current_stage;

        switch (stage) {
          case 'Drying':
            return currentStage === 'drying_out';
          case 'Bucking':
            return currentStage === 'bucking' && services.includes('bucking');
          case 'Machine Trim':
            return (currentStage === 'machine_trim' || currentStage === 'machine_trim_out') &&
                   services.includes('machine_trim');
          case 'Hand Trim':
            return (currentStage === 'trimming' || currentStage === 'trimming_out') &&
                   services.includes('hand_trim');
          case 'Bagging':
            return currentStage === 'bagging_in' && services.includes('bagging');
          case 'Final Audit':
            return currentStage === 'final_audit';
          default:
            return false;
        }
      });
    });

    relevantOrders.forEach((wo, index) => {
      if (index === 0) {
        queue.current.push(wo);
      } else if (index === 1) {
        queue.next.push(wo);
      } else {
        queue.queued.push(wo);
      }
    });

    return queue;
  }

  function formatDate(date: Date | string | null): string {
    if (!date) return 'N/A';
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function calculateTotalWeight(cocs: COC[]): number {
    return cocs.reduce((sum, coc) => {
      const weight = coc.manifest_weight_unit === 'lb'
        ? coc.manifest_weight * 454
        : coc.manifest_weight;
      return sum + weight;
    }, 0);
  }

  const dryingQueue = organizeQueue('Drying');
  const buckingQueue = organizeQueue('Bucking');
  const machineQueue = organizeQueue('Machine Trim');
  const handTrimQueue = organizeQueue('Hand Trim');
  const baggingQueue = organizeQueue('Bagging');
  const auditQueue = organizeQueue('Final Audit');

  const staffingNeeds = aggregateStaffingNeeds([
    ...buckingQueue.current.map(() => ({ stage: 'Bucking', hoursNeeded: 8 })),
    ...buckingQueue.next.map(() => ({ stage: 'Bucking', hoursNeeded: 8 })),
    ...buckingQueue.queued.map(() => ({ stage: 'Bucking', hoursNeeded: 8 })),
    ...machineQueue.current.map(() => ({ stage: 'Machine Trim', hoursNeeded: 8 })),
    ...machineQueue.next.map(() => ({ stage: 'Machine Trim', hoursNeeded: 8 })),
    ...machineQueue.queued.map(() => ({ stage: 'Machine Trim', hoursNeeded: 8 })),
    ...handTrimQueue.current.map(() => ({ stage: 'Hand Trim', hoursNeeded: 16 })),
    ...handTrimQueue.next.map(() => ({ stage: 'Hand Trim', hoursNeeded: 16 })),
    ...handTrimQueue.queued.map(() => ({ stage: 'Hand Trim', hoursNeeded: 16 })),
    ...baggingQueue.current.map(() => ({ stage: 'Bagging', hoursNeeded: 8 })),
    ...baggingQueue.next.map(() => ({ stage: 'Bagging', hoursNeeded: 8 })),
    ...baggingQueue.queued.map(() => ({ stage: 'Bagging', hoursNeeded: 8 })),
  ]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-rose-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading production queue...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          {error}
        </div>
      </div>
    );
  }

  const QueueSection = ({
    title,
    icon: Icon,
    queue,
    stageKey,
    showExpectedDown = false
  }: {
    title: string;
    icon: any;
    queue: StageQueue;
    stageKey: string;
    showExpectedDown?: boolean;
  }) => (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <div className="flex items-center gap-3 mb-4">
        <Icon className="w-6 h-6 text-rose-600" />
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        <span className="ml-auto text-sm text-gray-500">
          {queue.current.length + queue.next.length + queue.queued.length} in queue
        </span>
        <button
          onClick={() => setSelectedStage({ name: title, key: stageKey })}
          className="flex items-center gap-2 px-3 py-1.5 bg-rose-600 text-white text-sm rounded-lg hover:bg-rose-700 transition-colors font-medium"
          title="View all strains in this stage"
        >
          <Eye className="w-4 h-4" />
          View All
        </button>
      </div>

      <div className="space-y-4">
        {queue.current.length > 0 && (
          <div>
            <h4 className="text-sm font-medium text-gray-700 mb-2">Current</h4>
            {queue.current.map(wo => {
              const woIndex = workOrders.findIndex(w => w.id === wo.id);
              return (
                <div key={wo.id} className="bg-green-50 border border-green-200 rounded-lg p-3 mb-2">
                  <div className="flex justify-between items-start gap-3">
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{wo.name}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {wo.cocs?.length || 0} COC(s) • {(calculateTotalWeight(wo.cocs || []) / 454).toFixed(1)} lbs
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-right flex-shrink-0">
                        {wo.due_date && (
                          <p className="text-xs text-gray-500">
                            Due: {formatDate(wo.due_date)}
                          </p>
                        )}
                        {showExpectedDown && wo.cocs?.[0]?.created_at && (
                          <p className="text-xs text-green-600 mt-1">
                            Down: {formatDate(calculateDryingDownDate(new Date(wo.cocs[0].created_at)))}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col gap-1">
                        <button
                          onClick={() => moveWorkOrder(wo.id, 'up')}
                          disabled={woIndex === 0}
                          className="p-1 rounded hover:bg-green-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                          title="Move up in queue"
                        >
                          <ChevronUp className="w-4 h-4 text-gray-700" />
                        </button>
                        <button
                          onClick={() => moveWorkOrder(wo.id, 'down')}
                          disabled={woIndex === workOrders.length - 1}
                          className="p-1 rounded hover:bg-green-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                          title="Move down in queue"
                        >
                          <ChevronDown className="w-4 h-4 text-gray-700" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {queue.next.length > 0 && (
          <div>
            <h4 className="text-sm font-medium text-gray-700 mb-2">Next</h4>
            {queue.next.map(wo => {
              const woIndex = workOrders.findIndex(w => w.id === wo.id);
              return (
                <div key={wo.id} className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-2">
                  <div className="flex justify-between items-start gap-3">
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{wo.name}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {wo.cocs?.length || 0} COC(s) • {(calculateTotalWeight(wo.cocs || []) / 454).toFixed(1)} lbs
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-right flex-shrink-0">
                        {wo.due_date && (
                          <p className="text-xs text-gray-500">
                            Due: {formatDate(wo.due_date)}
                          </p>
                        )}
                        {showExpectedDown && wo.cocs?.[0]?.created_at && (
                          <p className="text-xs text-yellow-600 mt-1">
                            Down: {formatDate(calculateDryingDownDate(new Date(wo.cocs[0].created_at)))}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col gap-1">
                        <button
                          onClick={() => moveWorkOrder(wo.id, 'up')}
                          disabled={woIndex === 0}
                          className="p-1 rounded hover:bg-yellow-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                          title="Move up in queue"
                        >
                          <ChevronUp className="w-4 h-4 text-gray-700" />
                        </button>
                        <button
                          onClick={() => moveWorkOrder(wo.id, 'down')}
                          disabled={woIndex === workOrders.length - 1}
                          className="p-1 rounded hover:bg-yellow-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                          title="Move down in queue"
                        >
                          <ChevronDown className="w-4 h-4 text-gray-700" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {queue.queued.length > 0 && (
          <div>
            <h4 className="text-sm font-medium text-gray-700 mb-2">Queue ({queue.queued.length})</h4>
            <div className="space-y-2">
              {queue.queued.slice(0, 3).map(wo => {
                const woIndex = workOrders.findIndex(w => w.id === wo.id);
                return (
                  <div key={wo.id} className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                    <div className="flex justify-between items-start gap-3">
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">{wo.name}</p>
                        <p className="text-xs text-gray-500 mt-1">
                          {wo.cocs?.length || 0} COC(s) • {(calculateTotalWeight(wo.cocs || []) / 454).toFixed(1)} lbs
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {wo.due_date && (
                          <p className="text-xs text-gray-500 flex-shrink-0">
                            Due: {formatDate(wo.due_date)}
                          </p>
                        )}
                        <div className="flex flex-col gap-1">
                          <button
                            onClick={() => moveWorkOrder(wo.id, 'up')}
                            disabled={woIndex === 0}
                            className="p-1 rounded hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                            title="Move up in queue"
                          >
                            <ChevronUp className="w-4 h-4 text-gray-700" />
                          </button>
                          <button
                            onClick={() => moveWorkOrder(wo.id, 'down')}
                            disabled={woIndex === workOrders.length - 1}
                            className="p-1 rounded hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                            title="Move down in queue"
                          >
                            <ChevronDown className="w-4 h-4 text-gray-700" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              {queue.queued.length > 3 && (
                <p className="text-xs text-gray-500 text-center py-2">
                  +{queue.queued.length - 3} more
                </p>
              )}
            </div>
          </div>
        )}

        {queue.current.length === 0 && queue.next.length === 0 && queue.queued.length === 0 && (
          <p className="text-sm text-gray-500 text-center py-4">No work orders in queue</p>
        )}
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="mb-8">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold text-gray-900">Production Queue</h1>
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${
              environment === 'sandbox'
                ? 'bg-yellow-100 text-yellow-800 border border-yellow-300'
                : 'bg-green-100 text-green-800 border border-green-300'
            }`}>
              {environment === 'sandbox' ? 'Sandbox' : 'Production'}
            </span>
          </div>
          <button
            onClick={() => setEnvironment(environment === 'sandbox' ? 'production' : 'sandbox')}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium text-gray-700"
          >
            <RefreshCw className="w-4 h-4" />
            Switch to {environment === 'sandbox' ? 'Production' : 'Sandbox'}
          </button>
        </div>
        <p className="text-gray-600">Real-time view of all work orders in {environment}</p>
      </div>

      {staffingNeeds.length > 0 && (
        <div className="bg-gradient-to-r from-rose-50 to-pink-50 rounded-lg shadow-sm border border-rose-200 p-6 mb-6">
          <div className="flex items-center gap-3 mb-4">
            <Users className="w-6 h-6 text-rose-600" />
            <h2 className="text-lg font-semibold text-gray-900">Staffing Recommendations</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {staffingNeeds.map(need => (
              <div key={need.stage} className="bg-white rounded-lg p-4 border border-rose-100">
                <p className="text-sm font-medium text-gray-700 mb-1">{need.stage}</p>
                <p className="text-2xl font-bold text-rose-600">{need.employeesNeeded}</p>
                <p className="text-xs text-gray-500 mt-1">employees needed</p>
                <div className="mt-2 pt-2 border-t border-gray-100">
                  <p className="text-xs text-gray-600">
                    {need.totalHours.toFixed(1)} total hours
                  </p>
                  <p className="text-xs text-gray-600">
                    {need.workPerDay.toFixed(1)} lbs/day per worker
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <QueueSection
          title="Drying"
          icon={Wind}
          queue={dryingQueue}
          stageKey="drying"
          showExpectedDown={true}
        />
        <QueueSection
          title="Bucking"
          icon={Package}
          queue={buckingQueue}
          stageKey="bucking"
        />
        <QueueSection
          title="Machine Trim"
          icon={Cog}
          queue={machineQueue}
          stageKey="machine_trim"
        />
        <QueueSection
          title="Hand Trim"
          icon={Scissors}
          queue={handTrimQueue}
          stageKey="hand_trim"
        />
        <QueueSection
          title="Bagging"
          icon={Package}
          queue={baggingQueue}
          stageKey="bagging"
        />
        <QueueSection
          title="Final Audit"
          icon={ClipboardCheck}
          queue={auditQueue}
          stageKey="final_audit"
        />
      </div>

      {selectedStage && (
        <StageDetailView
          stageName={selectedStage.name}
          stageKey={selectedStage.key}
          onClose={() => {
            setSelectedStage(null);
            loadProductionQueue();
          }}
        />
      )}
    </div>
  );
}
