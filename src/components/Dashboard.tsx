import { useState, useEffect } from 'react';
import { useSupabase } from '../lib/supabase';
import { useEnvironment } from '../lib/EnvironmentContext';
import { Package, Clock, CheckCircle, AlertTriangle, FolderOpen, ChevronDown, ChevronRight, Trash2, Printer, Circle, Settings, BarChart3, FileText, Upload, X, DollarSign, Database, ListOrdered, FileDown } from 'lucide-react';
import ServiceSelector from './ServiceSelector';
import StrainStageReport from './StrainStageReport';
import SearchBar from './SearchBar';
import ManifestViewer from './ManifestViewer';
import SalesOrdersList from './SalesOrdersList';
import SalesOrderDetails from './SalesOrderDetails';
import { WorkOrderPDFExport } from './WorkOrderPDFExport';
import type { COC, Manifest, WorkOrder, Service, StageData, SalesOrder } from '../types';

interface DashboardProps {
  onCOCSelect: (coc: COC, workOrderName: string, workOrderId: string) => void;
  onPrintLabels: (cocs: COC[], workOrderName: string) => void;
  onViewReport: (workOrder: WorkOrder) => void;
  onSettingsClick?: () => void;
  openProcessWorkOrderId?: string | null;
  onProcessWorkOrderClose?: () => void;
}

interface COCWithManifest extends COC {
  manifest: Manifest;
}

interface ManifestWithCOCs extends Manifest {
  cocs: COC[];
}

interface WorkOrderWithManifests extends WorkOrder {
  manifests: ManifestWithCOCs[];
}

export default function Dashboard({ onCOCSelect, onPrintLabels, onViewReport, onSettingsClick, openProcessWorkOrderId, onProcessWorkOrderClose }: DashboardProps) {
  const supabase = useSupabase();
  const { environment } = useEnvironment();
  const [workOrders, setWorkOrders] = useState<WorkOrderWithManifests[]>([]);
  const [expandedWO, setExpandedWO] = useState<Set<string>>(new Set());
  const [expandedManifest, setExpandedManifest] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('active');
  const [facilityFilter, setFacilityFilter] = useState<'all' | 'Lancaster' | 'Salinas'>('all');
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);
  const [stageDataMap, setStageDataMap] = useState<Map<string, StageData>>(new Map());
  const [editingServicesCOC, setEditingServicesCOC] = useState<string | null>(null);
  const [showStrainReport, setShowStrainReport] = useState(false);
  const [searchHighlight, setSearchHighlight] = useState<{ woId?: string; manifestId?: string; cocId?: string } | null>(null);
  const [viewingManifest, setViewingManifest] = useState<{ id: string; number: string; pdfPath: string | null } | null>(null);
  const [editingWeight, setEditingWeight] = useState<{ cocId: string; weight: string; unit: 'lb' | 'g' } | null>(null);
  const [uploadingRecordManifest, setUploadingRecordManifest] = useState<{ workOrderId: string; workOrderName: string } | null>(null);
  const [editingStrainName, setEditingStrainName] = useState<{ cocId: string; strainName: string } | null>(null);
  const [showSalesOrders, setShowSalesOrders] = useState(false);
  const [linkingSalesOrder, setLinkingSalesOrder] = useState<{ workOrderId: string; workOrderName: string; currentSalesOrderId?: string } | null>(null);
  const [salesOrders, setSalesOrders] = useState<any[]>([]);
  const [viewingSalesOrderAction, setViewingSalesOrderAction] = useState<{ workOrderId: string; workOrderName: string; salesOrderId: string } | null>(null);
  const [viewingSalesOrderDetails, setViewingSalesOrderDetails] = useState<string | null>(null);
  const [processingWorkOrder, setProcessingWorkOrder] = useState<WorkOrderWithManifests | null>(null);
  const [exportingWorkOrder, setExportingWorkOrder] = useState<WorkOrder | null>(null);

  useEffect(() => {
    fetchWorkOrders();
    fetchSalesOrders();

    const workOrdersChannel = supabase
      .channel('work_orders_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'work_orders' }, () => {
        fetchWorkOrders();
      })
      .subscribe();

    const manifestsChannel = supabase
      .channel('manifests_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'manifests' }, () => {
        fetchWorkOrders();
      })
      .subscribe();

    const cocsChannel = supabase
      .channel('cocs_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cocs' }, () => {
        fetchWorkOrders();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(workOrdersChannel);
      supabase.removeChannel(manifestsChannel);
      supabase.removeChannel(cocsChannel);
    };
  }, []);

  useEffect(() => {
    if (openProcessWorkOrderId && workOrders.length > 0) {
      const workOrder = workOrders.find(wo => wo.id === openProcessWorkOrderId);
      if (workOrder) {
        setProcessingWorkOrder(workOrder);
      }
    }
  }, [openProcessWorkOrderId, workOrders]);

  const fetchSalesOrders = async () => {
    try {
      const { data, error } = await supabase
        .from('sales_orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSalesOrders(data || []);
    } catch (err) {
      console.error('Error fetching sales orders:', err);
    }
  };

  const linkSalesOrderToWorkOrder = async (workOrderId: string, salesOrderId: string | null) => {
    try {
      const { error } = await supabase
        .from('work_orders')
        .update({ sales_order_id: salesOrderId })
        .eq('id', workOrderId);

      if (error) throw error;
      await fetchWorkOrders();
      setLinkingSalesOrder(null);
    } catch (err) {
      console.error('Error linking sales order:', err);
    }
  };

  const isSalesOrderAssigned = (salesOrderId: string) => {
    return workOrders.some(wo => wo.sales_order_id === salesOrderId);
  };

  const uploadRecordManifest = async (workOrderId: string, file: File, manifestNumber: string, notes: string) => {
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${manifestNumber}.${fileExt}`;
      const filePath = `manifests/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('manifest-pdfs')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { error: insertError } = await supabase
        .from('manifests')
        .insert({
          work_order_id: workOrderId,
          manifest_number: manifestNumber,
          received_date: new Date().toISOString().split('T')[0],
          total_weight: 0,
          notes: notes || 'Record-keeping only - no COCs created',
          pdf_file_path: filePath,
          pdf_uploaded_at: new Date().toISOString()
        });

      if (insertError) throw insertError;

      await fetchWorkOrders();
      setUploadingRecordManifest(null);
    } catch (error) {
      console.error('Error uploading record manifest:', error);
      alert('Failed to upload manifest for record-keeping');
    }
  };

  const updateManifestWeight = async (cocId: string, newWeight: number, unit: 'lb' | 'g') => {
    try {
      const { error } = await supabase
        .from('cocs')
        .update({
          manifest_weight: newWeight,
          manifest_weight_unit: unit
        })
        .eq('id', cocId);

      if (error) throw error;
      await fetchWorkOrders();
      setEditingWeight(null);
    } catch (error) {
      console.error('Error updating manifest weight:', error);
      alert('Failed to update manifest weight');
    }
  };

  const updateStrainName = async (cocId: string, newStrainName: string) => {
    try {
      const trimmedName = newStrainName.trim();
      if (!trimmedName) {
        alert('Strain name cannot be empty');
        return;
      }

      const { error } = await supabase
        .from('cocs')
        .update({ strain_name: trimmedName })
        .eq('id', cocId);

      if (error) throw error;
      await fetchWorkOrders();
      setEditingStrainName(null);
    } catch (error) {
      console.error('Error updating strain name:', error);
      alert('Failed to update strain name');
    }
  };

  const deleteCOC = async (cocId: string, strainName: string) => {
    if (!confirm(`Are you sure you want to delete the strain "${strainName}"? This will permanently delete all associated data including weights, stages, and audit information. This action cannot be undone.`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('cocs')
        .delete()
        .eq('id', cocId);

      if (error) throw error;
      await fetchWorkOrders();
    } catch (error) {
      console.error('Error deleting COC:', error);
      alert('Failed to delete strain. Please try again.');
    }
  };

  const deleteManifest = async (manifestId: string, manifestNumber: string) => {
    const manifest = workOrders.flatMap(wo => wo.manifests).find(m => m.id === manifestId);
    const hasCOCs = manifest && manifest.cocs && manifest.cocs.length > 0;

    if (hasCOCs) {
      if (!confirm(`Manifest ${manifestNumber} contains ${manifest.cocs.length} strain(s). Are you sure you want to delete this manifest and ALL of its strains? This will permanently delete all associated data. This action cannot be undone.`)) {
        return;
      }
    } else {
      if (!confirm(`Are you sure you want to delete manifest ${manifestNumber}? This action cannot be undone.`)) {
        return;
      }
    }

    try {
      const { error } = await supabase
        .from('manifests')
        .delete()
        .eq('id', manifestId);

      if (error) throw error;
      await fetchWorkOrders();
      setExpandedManifest((prev) => {
        const newSet = new Set(prev);
        newSet.delete(manifestId);
        return newSet;
      });
    } catch (error) {
      console.error('Error deleting manifest:', error);
      alert('Failed to delete manifest. Please try again.');
    }
  };

  const fetchWorkOrders = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('work_orders')
        .select(`
          *,
          manifests:manifests(
            *,
            cocs:cocs(*)
          )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setWorkOrders(data as any);

      if (data && data.length > 0) {
        setExpandedWO(new Set([data[0].id]));
        const allCOCs = (data as WorkOrderWithManifests[]).flatMap(wo => wo.manifests.flatMap(m => m.cocs));
        await fetchStageDataForCOCs(allCOCs);
      }
    } catch (error) {
      console.error('Error fetching work orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleWO = (id: string) => {
    const newExpanded = new Set(expandedWO);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedWO(newExpanded);
  };

  const toggleManifest = (id: string) => {
    const newExpanded = new Set(expandedManifest);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedManifest(newExpanded);
  };

  const handleDeleteWorkOrder = async (id: string) => {
    try {
      const { error } = await supabase
        .from('work_orders')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setDeleteConfirm(null);
      fetchWorkOrders();
    } catch (error) {
      console.error('Error deleting work order:', error);
    }
  };

  const fetchStageDataForCOCs = async (cocs: COC[]) => {
    const newStageDataMap = new Map<string, StageData>();

    for (const coc of cocs) {
      const [intake, dryingOut, bucking, machineTrim, machineTrimOut, trimming, trimmingOut, baggingIn, finalAudit] = await Promise.all([
        supabase.from('intake_weights').select('*').eq('coc_id', coc.id),
        supabase.from('drying_out_totes').select('*').eq('coc_id', coc.id),
        supabase.from('bucking_totes').select('*').eq('coc_id', coc.id),
        supabase.from('machine_trim_totes').select('*').eq('coc_id', coc.id),
        supabase.from('machine_trim_out_totes').select('*').eq('coc_id', coc.id),
        supabase.from('trimming_totes').select('*').eq('coc_id', coc.id),
        supabase.from('trimming_out_totes').select('*').eq('coc_id', coc.id),
        supabase.from('bagging_in_totes').select('*').eq('coc_id', coc.id),
        supabase.from('final_audit').select('*').eq('coc_id', coc.id).maybeSingle(),
      ]);

      newStageDataMap.set(coc.id, {
        intake: intake.data || [],
        dryingOut: dryingOut.data || [],
        bucking: bucking.data || [],
        machineTrim: machineTrim.data || [],
        machineTrimOut: machineTrimOut.data || [],
        trimming: trimming.data || [],
        trimmingOut: trimmingOut.data || [],
        baggingIn: baggingIn.data || [],
        finalAudit: finalAudit.data || undefined,
      });
    }

    setStageDataMap(newStageDataMap);
  };

  const getStageStatus = (coc: COC, stageKey: string): 'completed' | 'in_progress' | 'incomplete' => {
    const stageOrder = ['intake', 'drying_out', 'bucking', 'machine_trim', 'machine_trim_out', 'trimming', 'trimming_out', 'bagging_in', 'final_audit', 'completed'];
    const currentIndex = stageOrder.indexOf(coc.current_stage);
    const checkIndex = stageOrder.indexOf(stageKey);

    const stageData = stageDataMap.get(coc.id);
    if (!stageData) return 'incomplete';

    const hasData =
      (stageKey === 'intake' && stageData.intake.length > 0) ||
      (stageKey === 'drying_out' && stageData.dryingOut.length > 0) ||
      (stageKey === 'bucking' && stageData.bucking.length > 0) ||
      (stageKey === 'machine_trim' && stageData.machineTrim.length > 0) ||
      (stageKey === 'machine_trim_out' && stageData.machineTrimOut.length > 0) ||
      (stageKey === 'trimming' && stageData.trimming.length > 0) ||
      (stageKey === 'trimming_out' && stageData.trimmingOut.length > 0) ||
      (stageKey === 'bagging_in' && stageData.baggingIn.length > 0) ||
      (stageKey === 'final_audit' && !!stageData.finalAudit);

    if (checkIndex === currentIndex) {
      return hasData ? 'in_progress' : 'incomplete';
    }

    if (checkIndex > currentIndex) {
      return 'incomplete';
    }

    return hasData ? 'completed' : 'incomplete';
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
    }

    if (services.includes('hand_trim')) {
      stages.push('trimming', 'bagging');
    }

    stages.push('final_audit');

    return stages;
  };

  const handleServicesChange = async (cocId: string, newServices: Service[]) => {
    const { error } = await supabase
      .from('cocs')
      .update({ services: newServices })
      .eq('id', cocId);

    if (!error) {
      setEditingServicesCOC(null);
      fetchWorkOrders();
    }
  };

  const getAllCOCs = () => {
    return workOrders.flatMap(wo =>
      wo.manifests.flatMap(m => m.cocs)
    );
  };

  const handleSearchResult = (result: any) => {
    if (result.type === 'work_order' && result.workOrder) {
      setExpandedWO(new Set([result.workOrder.id]));
      setSearchHighlight({ woId: result.workOrder.id });
      setTimeout(() => setSearchHighlight(null), 3000);

      setTimeout(() => {
        const element = document.getElementById(`work-order-${result.workOrder.id}`);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 100);
    } else if (result.type === 'strain' || result.type === 'package_tag') {
      if (result.coc) {
        const workOrder = workOrders.find(wo =>
          wo.manifests.some(m => m.cocs.some(c => c.id === result.coc.id))
        );
        if (workOrder) {
          onCOCSelect(result.coc, workOrder.name, workOrder.id);
        } else {
          onCOCSelect(result.coc, 'Unknown', '');
        }
      }
    }
  };

  const filteredWorkOrders = workOrders
    .filter(wo => {
      if (facilityFilter === 'all') return true;
      return wo.facility === facilityFilter;
    })
    .map(wo => ({
      ...wo,
      manifests: wo.manifests.map(m => ({
        ...m,
        cocs: m.cocs.filter(coc => {
          if (filter === 'completed') return coc.completed;
          if (filter === 'active') return !coc.completed;
          return true;
        })
      })).filter(m => m.cocs.length > 0)
    })).filter(wo => wo.manifests.length > 0);

  const allCOCs = getAllCOCs();
  const stats = {
    total: allCOCs.length,
    active: allCOCs.filter((c) => !c.completed).length,
    completed: allCOCs.filter((c) => c.completed).length,
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-rose-800 text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <>
      {processingWorkOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[80vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">Process: {processingWorkOrder.name}</h2>
              <button
                onClick={() => {
                  setProcessingWorkOrder(null);
                  if (onProcessWorkOrderClose) {
                    onProcessWorkOrderClose();
                  }
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              <p className="text-sm text-gray-600 mb-4">
                Select a strain to start processing
              </p>
              <div className="space-y-3">
                {processingWorkOrder.manifests.map((manifest) => (
                  <div key={manifest.id} className="bg-gray-50 rounded-lg p-4">
                    <h3 className="text-sm font-semibold text-gray-900 mb-3">
                      Manifest {manifest.manifest_number}
                    </h3>
                    <div className="space-y-2">
                      {manifest.cocs.map((coc) => {
                        const stageData = stageDataMap.get(coc.id);
                        const hasIntakeData = stageData && stageData.intake.length > 0;
                        const isCompleted = coc.completed;
                        const currentStage = coc.current_stage;

                        return (
                          <button
                            key={coc.id}
                            onClick={() => {
                              onCOCSelect(coc, processingWorkOrder.name, processingWorkOrder.id);
                              setProcessingWorkOrder(null);
                            }}
                            className={`w-full flex items-center justify-between p-3 bg-white rounded-lg border-2 transition-all hover:shadow-md ${
                              isCompleted
                                ? 'border-rose-200 hover:border-rose-300'
                                : hasIntakeData
                                ? 'border-slate-300 hover:border-slate-400'
                                : 'border-gray-200 hover:border-rose-500'
                            }`}
                          >
                            <div className="flex-1 text-left">
                              <div className="flex items-center gap-3">
                                <span className="font-semibold text-gray-900">{coc.strain_name}</span>
                                {isCompleted && (
                                  <span className="px-2 py-0.5 text-xs font-semibold rounded bg-rose-100 text-rose-900">
                                    Completed
                                  </span>
                                )}
                                {!isCompleted && hasIntakeData && (
                                  <span className="px-2 py-0.5 text-xs font-semibold rounded bg-slate-100 text-slate-900">
                                    In Progress
                                  </span>
                                )}
                                {!isCompleted && !hasIntakeData && (
                                  <span className="px-2 py-0.5 text-xs font-semibold rounded bg-amber-100 text-amber-900">
                                    Not Started
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-4 mt-1">
                                <span className="text-sm text-gray-600">
                                  {coc.manifest_weight.toFixed(2)} {coc.manifest_weight_unit || 'g'}
                                </span>
                                {coc.package_tag && (
                                  <span className="text-xs text-gray-500">{coc.package_tag}</span>
                                )}
                                {!isCompleted && (
                                  <span className="text-xs text-gray-500">
                                    Stage: {currentStage.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="text-rose-800 font-medium">
                              {isCompleted ? 'View →' : 'Process →'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3 p-6 border-t border-gray-200">
              <button
                onClick={() => {
                  setProcessingWorkOrder(null);
                  if (onProcessWorkOrderClose) {
                    onProcessWorkOrderClose();
                  }
                }}
                className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {viewingManifest && (
        <ManifestViewer
          manifestId={viewingManifest.id}
          manifestNumber={viewingManifest.number}
          pdfFilePath={viewingManifest.pdfPath}
          onClose={() => setViewingManifest(null)}
        />
      )}

      {showStrainReport && (
        <StrainStageReport
          workOrders={workOrders.filter(wo => {
            if (facilityFilter === 'all') return true;
            return wo.facility === facilityFilter;
          })}
          stageDataMap={stageDataMap}
          onClose={() => setShowStrainReport(false)}
        />
      )}

      {showSalesOrders && (
        <SalesOrdersList
          onClose={() => setShowSalesOrders(false)}
        />
      )}

      {viewingSalesOrderAction && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Sales Order Actions</h3>
            <p className="text-gray-700 mb-6">
              Choose an action for the sales order linked to "<span className="font-semibold">{viewingSalesOrderAction.workOrderName}</span>"
            </p>
            <div className="flex flex-col gap-3">
              <button
                onClick={() => {
                  setViewingSalesOrderDetails(viewingSalesOrderAction.salesOrderId);
                  setViewingSalesOrderAction(null);
                }}
                className="w-full px-4 py-3 bg-slate-700 text-white rounded-lg font-semibold hover:bg-slate-800 transition-colors"
              >
                View Sales Order
              </button>
              <button
                onClick={() => {
                  setLinkingSalesOrder({
                    workOrderId: viewingSalesOrderAction.workOrderId,
                    workOrderName: viewingSalesOrderAction.workOrderName,
                    currentSalesOrderId: viewingSalesOrderAction.salesOrderId
                  });
                  setViewingSalesOrderAction(null);
                }}
                className="w-full px-4 py-3 bg-rose-800 text-white rounded-lg font-semibold hover:bg-rose-900 transition-colors"
              >
                Change Assigned SO
              </button>
              <button
                onClick={() => setViewingSalesOrderAction(null)}
                className="w-full px-4 py-3 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {viewingSalesOrderDetails && (
        <SalesOrderDetails
          salesOrder={salesOrders.find(so => so.id === viewingSalesOrderDetails) as SalesOrder}
          onClose={() => setViewingSalesOrderDetails(null)}
        />
      )}

      {linkingSalesOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold text-gray-900 mb-4">
              {linkingSalesOrder.currentSalesOrderId ? 'Change Sales Order' : 'Link Sales Order'}
            </h3>
            <p className="text-gray-700 mb-4">
              {linkingSalesOrder.currentSalesOrderId ? 'Select a different' : 'Select a'} sales order to link to "<span className="font-semibold">{linkingSalesOrder.workOrderName}</span>"
            </p>
            <select
              defaultValue={linkingSalesOrder.currentSalesOrderId || ''}
              onChange={(e) => {
                linkSalesOrderToWorkOrder(linkingSalesOrder.workOrderId, e.target.value || null);
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-transparent mb-4"
            >
              <option value="">No Sales Order</option>
              {salesOrders.filter(so => !isSalesOrderAssigned(so.id) || so.id === linkingSalesOrder.currentSalesOrderId).map((so) => (
                <option key={so.id} value={so.id}>
                  {so.sales_order_number} - {so.client_name}
                </option>
              ))}
            </select>
            <div className="flex gap-3">
              <button
                onClick={() => setLinkingSalesOrder(null)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Confirm Delete</h3>
            <p className="text-gray-700 mb-6">
              Are you sure you want to clear all data from "<span className="font-semibold">{deleteConfirm.name}</span>"?
              This will permanently delete the work order and all associated manifests and COCs.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => handleDeleteWorkOrder(deleteConfirm.id)}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 transition-colors"
              >
                Delete
              </button>
              <button
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div className="flex-1">
            <SearchBar onResultSelect={handleSearchResult} />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-xl shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total COCs</p>
              <p className="text-3xl font-bold text-gray-900">{stats.total}</p>
            </div>
            <Package className="w-12 h-12 text-rose-800" />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Active</p>
              <p className="text-3xl font-bold text-amber-600">{stats.active}</p>
            </div>
            <Clock className="w-12 h-12 text-amber-600" />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Completed</p>
              <p className="text-3xl font-bold text-rose-800">{stats.completed}</p>
            </div>
            <CheckCircle className="w-12 h-12 text-rose-800" />
          </div>
        </div>

        <button
          onClick={onSettingsClick}
          className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow text-left w-full"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Account</p>
              <p className="text-base font-semibold text-gray-900">Settings</p>
            </div>
            <Settings className="w-12 h-12 text-gray-400" />
          </div>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-white rounded-xl shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-1">Production Queue</h2>
              <p className="text-sm text-gray-600">Track work orders through all stages</p>
            </div>
            <button
              onClick={() => {
                const width = 1400;
                const height = 900;
                const left = (window.screen.width - width) / 2;
                const top = (window.screen.height - height) / 2;
                window.open(
                  `${window.location.origin}${window.location.pathname}?popup=queue`,
                  'ProductionQueue',
                  `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
                );
              }}
              className="flex items-center gap-2 px-4 py-2 bg-rose-600 text-white rounded-lg font-semibold hover:bg-rose-700 transition-colors"
            >
              <ListOrdered className="w-5 h-5" />
              View
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-1">Strain Stage Report</h2>
              <p className="text-sm text-gray-600">View weight distribution across all stages</p>
            </div>
            <button
              onClick={() => setShowStrainReport(true)}
              className="flex items-center gap-2 px-4 py-2 bg-rose-800 text-white rounded-lg font-semibold hover:bg-rose-900 transition-colors"
            >
              <BarChart3 className="w-5 h-5" />
              View
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-1">Sales Orders</h2>
              <p className="text-sm text-gray-600">Manage anticipated orders and pricing</p>
            </div>
            <button
              onClick={() => setShowSalesOrders(true)}
              className="flex items-center gap-2 px-4 py-2 bg-slate-700 text-white rounded-lg font-semibold hover:bg-slate-800 transition-colors"
            >
              <DollarSign className="w-5 h-5" />
              Manage
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Work Orders</h2>
          <div className="flex flex-col gap-3">
            <div className="flex gap-2">
              <button
                onClick={() => setFilter('all')}
                className={`px-4 py-2 rounded-lg transition-colors ${
                  filter === 'all'
                    ? 'bg-rose-800 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setFilter('active')}
                className={`px-4 py-2 rounded-lg transition-colors ${
                  filter === 'active'
                    ? 'bg-rose-800 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Active
              </button>
              <button
                onClick={() => setFilter('completed')}
                className={`px-4 py-2 rounded-lg transition-colors ${
                  filter === 'completed'
                    ? 'bg-rose-800 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Completed
              </button>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setFacilityFilter('all')}
                className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                  facilityFilter === 'all'
                    ? 'bg-slate-700 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Both Facilities
              </button>
              <button
                onClick={() => setFacilityFilter('Lancaster')}
                className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                  facilityFilter === 'Lancaster'
                    ? 'bg-slate-700 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Lancaster
              </button>
              <button
                onClick={() => setFacilityFilter('Salinas')}
                className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                  facilityFilter === 'Salinas'
                    ? 'bg-slate-700 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Salinas
              </button>
            </div>
          </div>
        </div>

        {filteredWorkOrders.length === 0 ? (
          <div className="text-center py-12">
            <AlertTriangle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 text-lg">No work orders found</p>
            <p className="text-gray-500 text-sm mt-2">Create a work order to get started</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredWorkOrders.map((wo) => (
              <div
                key={wo.id}
                id={`work-order-${wo.id}`}
                className={`border border-gray-200 rounded-lg ${
                  searchHighlight?.woId === wo.id ? 'ring-2 ring-rose-500 bg-rose-50' : ''
                }`}
              >
                <div className="flex items-center justify-between p-4 hover:bg-gray-50 transition-colors">
                  <div
                    className="flex items-center gap-3 flex-1 cursor-pointer"
                    onClick={() => toggleWO(wo.id)}
                  >
                    {expandedWO.has(wo.id) ? (
                      <ChevronDown className="w-5 h-5 text-gray-500" />
                    ) : (
                      <ChevronRight className="w-5 h-5 text-gray-500" />
                    )}
                    <FolderOpen className="w-6 h-6 text-rose-800" />
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-semibold text-gray-900">{wo.name}</h3>
                        <span className={`px-2 py-0.5 text-xs font-semibold rounded ${
                          wo.facility === 'Lancaster'
                            ? 'bg-slate-100 text-slate-900'
                            : 'bg-rose-100 text-rose-900'
                        }`}>
                          {wo.facility}
                        </span>
                        {wo.sales_order_id && salesOrders.find(so => so.id === wo.sales_order_id) && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setViewingSalesOrderAction({
                                workOrderId: wo.id,
                                workOrderName: wo.name,
                                salesOrderId: wo.sales_order_id
                              });
                            }}
                            className="px-2 py-0.5 text-xs font-semibold rounded bg-slate-50 text-slate-800 hover:bg-slate-100 transition-colors flex items-center gap-1"
                            title="Click to view or change sales order"
                          >
                            <DollarSign className="w-3 h-3" />
                            {salesOrders.find(so => so.id === wo.sales_order_id)?.sales_order_number}
                          </button>
                        )}
                      </div>
                      <p className="text-sm text-gray-500">
                        {wo.manifests.length} manifest{wo.manifests.length !== 1 ? 's' : ''} •
                        {' '}{wo.manifests.reduce((sum, m) => sum + m.cocs.length, 0)} COC{wo.manifests.reduce((sum, m) => sum + m.cocs.length, 0) !== 1 ? 's' : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-sm text-gray-500">
                      {new Date(wo.created_at).toLocaleDateString()}
                    </div>
                    {wo.manifests.reduce((sum, m) => sum + m.cocs.length, 0) > 0 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setProcessingWorkOrder(wo);
                        }}
                        className="flex items-center gap-2 px-3 py-2 bg-rose-600 text-white text-sm rounded-lg hover:bg-rose-700 transition-colors font-semibold"
                        title="Process work order strains"
                      >
                        <Package className="w-4 h-4" />
                        Process WO
                      </button>
                    )}
                    {wo.manifests.some(m => m.cocs.some(c => c.completed)) && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onViewReport(wo);
                        }}
                        className="flex items-center gap-2 px-3 py-2 bg-slate-700 text-white text-sm rounded-lg hover:bg-slate-800 transition-colors font-semibold"
                        title="View work order report (includes completed COCs)"
                      >
                        <BarChart3 className="w-4 h-4" />
                        Report
                      </button>
                    )}
                    {wo.manifests.reduce((sum, m) => sum + m.cocs.length, 0) > 0 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setExportingWorkOrder(wo);
                        }}
                        className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors font-semibold"
                        title="Export work order as PDF"
                      >
                        <FileDown className="w-4 h-4" />
                        Export
                      </button>
                    )}
                    {!wo.sales_order_id && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setLinkingSalesOrder({ workOrderId: wo.id, workOrderName: wo.name });
                        }}
                        className="p-2 text-slate-700 hover:bg-slate-50 rounded transition-colors"
                        title="Link sales order"
                      >
                        <DollarSign className="w-5 h-5" />
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteConfirm({ id: wo.id, name: wo.name });
                      }}
                      className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors"
                      title="Delete work order"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {expandedWO.has(wo.id) && (
                  <div className="border-t border-gray-200 bg-gray-50 p-4">
                    <div className="mb-3 flex justify-end">
                      <button
                        onClick={() => setUploadingRecordManifest({ workOrderId: wo.id, workOrderName: wo.name })}
                        className="flex items-center gap-2 px-3 py-2 bg-slate-700 text-white text-sm rounded-lg hover:bg-slate-800 transition-colors font-semibold"
                        title="Upload additional manifest PDF for record-keeping"
                      >
                        <Upload className="w-4 h-4" />
                        Upload Record Manifest
                      </button>
                    </div>
                    <div className="space-y-3">
                      {wo.manifests.map((manifest) => (
                        <div key={manifest.id} className="bg-white border border-gray-200 rounded-lg">
                          <div className="flex items-center justify-between p-3">
                            <div
                              className={`flex items-center gap-2 flex-1 py-2 px-2 -mx-2 rounded ${
                                manifest.cocs.length > 0 ? 'cursor-pointer hover:bg-gray-50 transition-colors' : ''
                              }`}
                              onClick={() => manifest.cocs.length > 0 && toggleManifest(manifest.id)}
                            >
                              {manifest.cocs.length > 0 && (
                                expandedManifest.has(manifest.id) ? (
                                  <ChevronDown className="w-4 h-4 text-gray-400" />
                                ) : (
                                  <ChevronRight className="w-4 h-4 text-gray-400" />
                                )
                              )}
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-gray-900">
                                    Manifest {manifest.manifest_number}
                                  </span>
                                  {manifest.cocs.length === 0 && (
                                    <span className="px-2 py-0.5 text-xs font-semibold rounded bg-slate-100 text-slate-900">
                                      Record Only
                                    </span>
                                  )}
                                </div>
                                <span className="text-sm text-gray-500">
                                  {manifest.cocs.length > 0
                                    ? `${manifest.cocs.length} COC${manifest.cocs.length !== 1 ? 's' : ''}`
                                    : manifest.notes || 'No COCs created'
                                  }
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              {manifest.cocs.length > 0 && (
                                <div className="text-sm text-gray-500">
                                  {manifest.total_weight.toFixed(2)} g
                                </div>
                              )}
                              {manifest.pdf_file_path && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setViewingManifest({
                                      id: manifest.id,
                                      number: manifest.manifest_number,
                                      pdfPath: manifest.pdf_file_path
                                    });
                                  }}
                                  className="flex items-center gap-1 px-2 py-1 text-sm bg-rose-50 text-rose-900 rounded hover:bg-rose-100 transition-colors"
                                  title="View PDF"
                                >
                                  <FileText className="w-4 h-4" />
                                  PDF
                                </button>
                              )}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteManifest(manifest.id, manifest.manifest_number);
                                }}
                                className="flex items-center gap-1 px-2 py-1 text-sm text-red-600 hover:bg-red-50 rounded transition-colors"
                                title="Delete manifest"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {expandedManifest.has(manifest.id) && (
                            <div className="border-t border-gray-200">
                              <table className="w-full">
                                <thead className="bg-gray-50">
                                  <tr className="border-b border-gray-200">
                                    <th className="text-left py-2 px-4 text-xs font-semibold text-gray-600">
                                      Strain
                                    </th>
                                    <th className="text-left py-2 px-4 text-xs font-semibold text-gray-600">
                                      Weight
                                    </th>
                                    <th className="text-left py-2 px-4 text-xs font-semibold text-gray-600">
                                      Stages
                                    </th>
                                    <th className="text-left py-2 px-4 text-xs font-semibold text-gray-600">
                                      Action
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {manifest.cocs.map((coc) => (
                                    <>
                                    <tr
                                      key={coc.id}
                                      className={`border-b border-gray-100 hover:bg-gray-50 transition-colors ${
                                        searchHighlight?.cocId === coc.id ? 'bg-rose-100' : ''
                                      }`}
                                    >
                                      <td className="py-3 px-4">
                                        {editingStrainName?.cocId === coc.id ? (
                                          <div className="flex items-center gap-2">
                                            <input
                                              type="text"
                                              value={editingStrainName.strainName}
                                              onChange={(e) => setEditingStrainName({ ...editingStrainName, strainName: e.target.value })}
                                              className="w-40 px-2 py-1 border border-gray-300 rounded text-sm"
                                              autoFocus
                                              onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                  updateStrainName(coc.id, editingStrainName.strainName);
                                                } else if (e.key === 'Escape') {
                                                  setEditingStrainName(null);
                                                }
                                              }}
                                            />
                                            <button
                                              onClick={() => updateStrainName(coc.id, editingStrainName.strainName)}
                                              className="px-2 py-1 bg-rose-800 text-white rounded text-xs hover:bg-rose-900"
                                            >
                                              Save
                                            </button>
                                            <button
                                              onClick={() => setEditingStrainName(null)}
                                              className="px-2 py-1 bg-gray-300 text-gray-700 rounded text-xs hover:bg-gray-400"
                                            >
                                              Cancel
                                            </button>
                                          </div>
                                        ) : (
                                          <div>
                                            <div className="flex items-center gap-2">
                                              <span className="text-sm font-medium text-gray-900">{coc.strain_name}</span>
                                              {!coc.completed && (
                                                <button
                                                  onClick={() => setEditingStrainName({
                                                    cocId: coc.id,
                                                    strainName: coc.strain_name
                                                  })}
                                                  className="text-slate-700 hover:text-slate-800 text-xs"
                                                  title="Edit strain name"
                                                >
                                                  Edit
                                                </button>
                                              )}
                                            </div>
                                            {coc.package_tag && (
                                              <div className="text-xs text-gray-500">{coc.package_tag}</div>
                                            )}
                                          </div>
                                        )}
                                      </td>
                                      <td className="py-3 px-4 text-sm text-gray-900">
                                        {editingWeight?.cocId === coc.id ? (
                                          <div className="flex items-center gap-2">
                                            <input
                                              type="number"
                                              step="0.01"
                                              value={editingWeight.weight}
                                              onChange={(e) => setEditingWeight({ ...editingWeight, weight: e.target.value })}
                                              className="w-24 px-2 py-1 border border-gray-300 rounded text-sm"
                                              autoFocus
                                            />
                                            <select
                                              value={editingWeight.unit}
                                              onChange={(e) => setEditingWeight({ ...editingWeight, unit: e.target.value as 'lb' | 'g' })}
                                              className="px-2 py-1 border border-gray-300 rounded text-sm"
                                            >
                                              <option value="lb">lb</option>
                                              <option value="g">g</option>
                                            </select>
                                            <button
                                              onClick={() => {
                                                const weight = parseFloat(editingWeight.weight);
                                                if (!isNaN(weight) && weight > 0) {
                                                  updateManifestWeight(coc.id, weight, editingWeight.unit);
                                                }
                                              }}
                                              className="px-2 py-1 bg-rose-800 text-white rounded text-xs hover:bg-rose-900"
                                            >
                                              Save
                                            </button>
                                            <button
                                              onClick={() => setEditingWeight(null)}
                                              className="px-2 py-1 bg-gray-300 text-gray-700 rounded text-xs hover:bg-gray-400"
                                            >
                                              Cancel
                                            </button>
                                          </div>
                                        ) : (
                                          <div className="flex items-center gap-2">
                                            <span>{coc.manifest_weight.toFixed(2)} {coc.manifest_weight_unit || 'g'}</span>
                                            {!coc.completed && (
                                              <button
                                                onClick={() => setEditingWeight({
                                                  cocId: coc.id,
                                                  weight: coc.manifest_weight.toString(),
                                                  unit: coc.manifest_weight_unit || 'g'
                                                })}
                                                className="text-slate-700 hover:text-slate-800 text-xs"
                                                title="Edit weight"
                                              >
                                                Edit
                                              </button>
                                            )}
                                          </div>
                                        )}
                                      </td>
                                      <td className="py-3 px-4">
                                        <div className="flex items-center gap-2">
                                          {getStagesForServices(coc.services || ['drying', 'bucking', 'hand_trim']).map((stage) => {
                                            const status = getStageStatus(coc, stage);
                                            const stageLabels: Record<string, string> = {
                                              intake: 'In',
                                              drying_out: 'Dry',
                                              bucking: 'Buck',
                                              machine_trim: 'MTrim',
                                              trimming: 'HTrim',
                                              bagging: 'Bag',
                                              final_audit: 'Audit'
                                            };
                                            return (
                                              <div
                                                key={stage}
                                                className="flex flex-col items-center"
                                                title={stageLabels[stage]}
                                              >
                                                {status === 'completed' ? (
                                                  <CheckCircle className="w-5 h-5 text-rose-800" />
                                                ) : status === 'in_progress' ? (
                                                  <Circle className="w-5 h-5 text-slate-700 fill-current" />
                                                ) : (
                                                  <Circle className="w-5 h-5 text-gray-300" />
                                                )}
                                                <span className="text-[10px] text-gray-500 mt-0.5">
                                                  {stageLabels[stage]}
                                                </span>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </td>
                                      <td className="py-3 px-4">
                                        <div className="flex items-center gap-2">
                                          <button
                                            onClick={() => onCOCSelect(coc, wo.name, wo.id)}
                                            className="text-rose-800 hover:text-rose-900 font-medium text-sm whitespace-nowrap"
                                          >
                                            {coc.completed ? 'View' : 'Process'}
                                          </button>
                                          {!coc.completed && (
                                            <button
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                setEditingServicesCOC(editingServicesCOC === coc.id ? null : coc.id);
                                              }}
                                              className="flex items-center gap-1 px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 rounded transition-colors whitespace-nowrap"
                                              title="Update services"
                                            >
                                              <Settings className="w-3 h-3" />
                                              Update Services
                                            </button>
                                          )}
                                          <button
                                            onClick={() => onPrintLabels([coc], wo.name)}
                                            className="flex items-center gap-1 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 rounded transition-colors whitespace-nowrap"
                                            title="Print label for this strain"
                                          >
                                            <Printer className="w-3 h-3" />
                                            Print Label
                                          </button>
                                          <button
                                            onClick={() => deleteCOC(coc.id, coc.strain_name)}
                                            className="flex items-center gap-1 px-2 py-1 text-xs text-red-600 hover:bg-red-50 rounded transition-colors whitespace-nowrap"
                                            title="Delete this strain"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                            Delete
                                          </button>
                                        </div>
                                      </td>
                                    </tr>
                                    {editingServicesCOC === coc.id && (
                                      <tr key={`${coc.id}-services`}>
                                        <td colSpan={4} className="px-4 py-4 bg-gray-50">
                                          <div className="max-w-2xl">
                                            <h4 className="text-sm font-semibold text-gray-900 mb-3">Update Services for {coc.strain_name}</h4>
                                            <ServiceSelector
                                              selectedServices={coc.services || ['drying', 'bucking', 'hand_trim']}
                                              onChange={(services) => handleServicesChange(coc.id, services)}
                                            />
                                          </div>
                                        </td>
                                      </tr>
                                    )}
                                    </>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>

    {uploadingRecordManifest && (
      <RecordManifestUpload
        workOrderId={uploadingRecordManifest.workOrderId}
        workOrderName={uploadingRecordManifest.workOrderName}
        onUpload={uploadRecordManifest}
        onClose={() => setUploadingRecordManifest(null)}
      />
    )}

    {exportingWorkOrder && (
      <WorkOrderPDFExport
        workOrder={exportingWorkOrder}
        onClose={() => setExportingWorkOrder(null)}
      />
    )}
    </>
  );
}

function RecordManifestUpload({ workOrderId, workOrderName, onUpload, onClose }: {
  workOrderId: string;
  workOrderName: string;
  onUpload: (workOrderId: string, file: File, manifestNumber: string, notes: string) => void;
  onClose: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [manifestNumber, setManifestNumber] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = () => {
    if (!file || !manifestNumber.trim()) {
      alert('Please select a file and enter a manifest number');
      return;
    }
    onUpload(workOrderId, file, manifestNumber, notes);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-2xl font-bold text-gray-900">Upload Record Manifest</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-gray-600">
            Upload an additional manifest PDF for <span className="font-semibold">{workOrderName}</span>.
            This is for record-keeping only and will not create any COCs.
          </p>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Manifest Number
            </label>
            <input
              type="text"
              value={manifestNumber}
              onChange={(e) => setManifestNumber(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
              placeholder="Enter manifest number"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              PDF File
            </label>
            <input
              type="file"
              accept=".pdf"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
            />
            {file && (
              <p className="mt-2 text-sm text-gray-600">Selected: {file.name}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
              placeholder="Add any notes about this manifest"
              rows={3}
            />
          </div>
        </div>

        <div className="flex gap-3 p-6 border-t border-gray-200">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            className="flex-1 px-4 py-2 bg-rose-800 text-white rounded-lg font-semibold hover:bg-rose-900 transition-colors"
          >
            Upload
          </button>
        </div>
      </div>
    </div>
  );
}
