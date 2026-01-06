import { useState, useEffect } from 'react';
import { X, ChevronDown, ChevronRight, Check, FileDown } from 'lucide-react';
import * as XLSX from 'xlsx';
import type { COC, StageData, Service } from '../types';

interface WorkOrderWithManifests {
  id: string;
  name: string;
  manifests: {
    id: string;
    manifest_number: string;
    cocs: COC[];
  }[];
}

interface StrainStageReportProps {
  workOrders: WorkOrderWithManifests[];
  stageDataMap: Map<string, StageData>;
  onClose: () => void;
}

interface StrainStageWeight {
  strainName: string;
  weightUnit: 'g' | 'lb';
  dryingIn: number;
  dryingInCompleted: boolean;
  buckingIn: number;
  buckingInCompleted: boolean;
  machineTrimIn: number;
  machineTrimInCompleted: boolean;
  trimmingIn: number;
  trimmingInCompleted: boolean;
  baggingIn: number;
  baggingInCompleted: boolean;
  finalAudit: number;
  finalAuditCompleted: boolean;
}

interface StageDetail {
  workOrderName: string;
  strainName: string;
  weight: number;
  weightUnit: 'g' | 'lb';
  packageTag?: string;
  cocId: string;
  services: Service[];
}

export default function StrainStageReport({ workOrders, stageDataMap, onClose }: StrainStageReportProps) {
  const [selectedStage, setSelectedStage] = useState<string | null>(null);
  const [expandedStrains, setExpandedStrains] = useState<Set<string>>(new Set());
  const [strainWeights, setStrainWeights] = useState<StrainStageWeight[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadWeights = async () => {
      setLoading(true);
      const weights = await calculateStrainStageWeights();
      setStrainWeights(weights);
      setLoading(false);
    };
    loadWeights();
  }, [workOrders, stageDataMap]);

  const toggleStrain = (strain: string) => {
    const newExpanded = new Set(expandedStrains);
    if (newExpanded.has(strain)) {
      newExpanded.delete(strain);
    } else {
      newExpanded.add(strain);
    }
    setExpandedStrains(newExpanded);
  };

  const gramsToLbs = (grams: number) => grams / 454;
  const convertWeight = (gramsWeight: number, targetUnit: 'g' | 'lb') => {
    return targetUnit === 'lb' ? gramsToLbs(gramsWeight) : gramsWeight;
  };

  const calculateStrainStageWeights = async (): Promise<StrainStageWeight[]> => {
    const strainMap = new Map<string, StrainStageWeight>();

    for (const wo of workOrders) {
      for (const manifest of wo.manifests) {
        for (const coc of manifest.cocs) {
          if (coc.completed) continue;

          const stageData = stageDataMap.get(coc.id);
          if (!stageData) continue;

          const key = coc.strain_name;
          const targetUnit = coc.manifest_weight_unit || 'g';
          if (!strainMap.has(key)) {
            strainMap.set(key, {
              strainName: coc.strain_name,
              weightUnit: targetUnit,
              dryingIn: 0,
              dryingInCompleted: false,
              buckingIn: 0,
              buckingInCompleted: false,
              machineTrimIn: 0,
              machineTrimInCompleted: false,
              trimmingIn: 0,
              trimmingInCompleted: false,
              baggingIn: 0,
              baggingInCompleted: false,
              finalAudit: 0,
              finalAuditCompleted: false,
            });
          }

          const strainWeight = strainMap.get(key)!;
          const services = coc.services || [];

          const hasDryingOut = stageData.dryingOut.length > 0;
          const hasBuckingOut = stageData.bucking.length > 0;
          const hasMachineTrimIn = stageData.machineTrim.length > 0;
          const hasMachineTrimOut = stageData.machineTrimOut.length > 0;
          const hasTrimmingIn = stageData.trimming.length > 0;
          const hasTrimmingOut = stageData.trimmingOut.length > 0;
          const hasBaggingIn = stageData.baggingIn.length > 0;
          const hasFinalAudit = !!stageData.finalAudit;

          if (services.includes('drying') && stageData.intake.length > 0) {
            if (!hasDryingOut) {
              const totalIntakeWeight = stageData.intake.reduce((sum, tote) => sum + tote.actual_weight, 0);
              strainWeight.dryingIn += convertWeight(totalIntakeWeight, targetUnit);
            } else {
              strainWeight.dryingInCompleted = true;
            }
          }

          if (services.includes('bucking')) {
            if (hasDryingOut && !hasBuckingOut) {
              const dryingOutWeight = stageData.dryingOut.reduce((sum, t) => sum + t.weight, 0);
              strainWeight.buckingIn += convertWeight(dryingOutWeight, targetUnit);
            } else if (hasBuckingOut) {
              strainWeight.buckingInCompleted = true;
            }
          }

          if (services.includes('machine_trim')) {
            if (hasMachineTrimIn) {
              if (services.includes('hand_trim')) {
                if (!hasMachineTrimOut) {
                  const machineTrimWeight = stageData.machineTrim.reduce((sum, t) => sum + t.bud_weight, 0);
                  strainWeight.machineTrimIn += convertWeight(machineTrimWeight, targetUnit);
                } else {
                  strainWeight.machineTrimInCompleted = true;
                }
              } else {
                if (!hasBaggingIn) {
                  const machineTrimWeight = stageData.machineTrim.reduce((sum, t) => sum + t.bud_weight, 0);
                  strainWeight.machineTrimIn += convertWeight(machineTrimWeight, targetUnit);
                } else {
                  strainWeight.machineTrimInCompleted = true;
                }
              }
            }
          }

          if (services.includes('hand_trim')) {
            if (hasTrimmingIn && !hasTrimmingOut) {
              const trimmingWeight = stageData.trimming.reduce((sum, t) => sum + t.bigs_weight + t.smalls_weight, 0);
              strainWeight.trimmingIn += convertWeight(trimmingWeight, targetUnit);
            } else if (hasTrimmingOut) {
              strainWeight.trimmingInCompleted = true;
            }
          }

          if (services.includes('hand_trim') || services.includes('machine_trim')) {
            if (hasBaggingIn && !hasFinalAudit) {
              const baggingWeight = stageData.baggingIn.reduce((sum, t) => sum + t.bigs_weight + t.smalls_weight, 0);
              strainWeight.baggingIn += convertWeight(baggingWeight, targetUnit);
            } else if (hasFinalAudit) {
              strainWeight.baggingInCompleted = true;
            }
          }

          if (hasFinalAudit) {
            const finalAuditWeight = stageData.finalAudit.a_grade_weight + stageData.finalAudit.b_grade_weight;
            strainWeight.finalAudit += convertWeight(finalAuditWeight, targetUnit);
            strainWeight.finalAuditCompleted = true;
          }
        }
      }
    }

    return Array.from(strainMap.values()).sort((a, b) => a.strainName.localeCompare(b.strainName));
  };

  const getStageDetails = (stageName: string): StageDetail[] => {
    const details: StageDetail[] = [];

    workOrders.forEach(wo => {
      wo.manifests.forEach(manifest => {
        manifest.cocs.forEach(coc => {
          if (coc.completed) return;

          const stageData = stageDataMap.get(coc.id);
          if (!stageData) return;

          const services = coc.services || [];
          const targetUnit = coc.manifest_weight_unit || 'g';
          let weight = 0;

          const hasDryingOut = stageData.dryingOut.length > 0;
          const hasBuckingOut = stageData.bucking.length > 0;
          const hasMachineTrimIn = stageData.machineTrim.length > 0;
          const hasMachineTrimOut = stageData.machineTrimOut.length > 0;
          const hasTrimmingIn = stageData.trimming.length > 0;
          const hasTrimmingOut = stageData.trimmingOut.length > 0;
          const hasBaggingIn = stageData.baggingIn.length > 0;
          const hasFinalAudit = !!stageData.finalAudit;

          switch (stageName) {
            case 'dryingIn':
              if (services.includes('drying') && stageData.intake.length > 0 && !hasDryingOut) {
                const intakeWeight = stageData.intake.reduce((sum, tote) => sum + tote.actual_weight, 0);
                weight = convertWeight(intakeWeight, targetUnit);
              }
              break;
            case 'buckingIn':
              if (services.includes('bucking') && hasDryingOut && !hasBuckingOut) {
                const dryingOutWeight = stageData.dryingOut.reduce((sum, t) => sum + t.weight, 0);
                weight = convertWeight(dryingOutWeight, targetUnit);
              }
              break;
            case 'machineTrimIn':
              if (services.includes('machine_trim')) {
                if (hasMachineTrimIn) {
                  if (services.includes('hand_trim')) {
                    if (!hasMachineTrimOut) {
                      const machineTrimWeight = stageData.machineTrim.reduce((sum, t) => sum + t.bud_weight, 0);
                      weight = convertWeight(machineTrimWeight, targetUnit);
                    }
                  } else {
                    if (!hasBaggingIn) {
                      const machineTrimWeight = stageData.machineTrim.reduce((sum, t) => sum + t.bud_weight, 0);
                      weight = convertWeight(machineTrimWeight, targetUnit);
                    }
                  }
                }
              }
              break;
            case 'trimmingIn':
              if (services.includes('hand_trim')) {
                if (hasTrimmingIn && !hasTrimmingOut) {
                  const trimmingWeight = stageData.trimming.reduce((sum, t) => sum + t.bigs_weight + t.smalls_weight, 0);
                  weight = convertWeight(trimmingWeight, targetUnit);
                }
              }
              break;
            case 'baggingIn':
              if (services.includes('hand_trim') || services.includes('machine_trim')) {
                if (hasBaggingIn && !hasFinalAudit) {
                  const baggingWeight = stageData.baggingIn.reduce((sum, t) => sum + t.bigs_weight + t.smalls_weight, 0);
                  weight = convertWeight(baggingWeight, targetUnit);
                }
              }
              break;
            case 'finalAudit':
              if (hasFinalAudit) {
                const finalAuditWeight = stageData.finalAudit.a_grade_weight + stageData.finalAudit.b_grade_weight;
                weight = convertWeight(finalAuditWeight, targetUnit);
              }
              break;
          }

          if (weight > 0) {
            details.push({
              workOrderName: wo.name,
              strainName: coc.strain_name,
              weight,
              weightUnit: targetUnit,
              packageTag: coc.package_tag,
              cocId: coc.id,
              services: coc.services || [],
            });
          }
        });
      });
    });

    return details.sort((a, b) => a.strainName.localeCompare(b.strainName));
  };

  const stageLabels: Record<string, string> = {
    dryingIn: 'Drying In',
    buckingIn: 'Bucking In',
    machineTrimIn: 'Machine Trim In',
    trimmingIn: 'Hand Trim In',
    baggingIn: 'Bagging In',
    finalAudit: 'Final Audit',
  };

  const exportToExcel = () => {
    const exportData = strainWeights.map(strain => ({
      'Strain': strain.strainName,
      'Drying In': strain.dryingInCompleted ? 'Complete' : strain.dryingIn > 0 ? `${strain.dryingIn.toFixed(2)} ${strain.weightUnit === 'lb' ? 'lbs' : 'g'}` : '-',
      'Bucking In': strain.buckingInCompleted ? 'Complete' : strain.buckingIn > 0 ? `${strain.buckingIn.toFixed(2)} ${strain.weightUnit === 'lb' ? 'lbs' : 'g'}` : '-',
      'Machine Trim In': strain.machineTrimInCompleted ? 'Complete' : strain.machineTrimIn > 0 ? `${strain.machineTrimIn.toFixed(2)} ${strain.weightUnit === 'lb' ? 'lbs' : 'g'}` : '-',
      'Hand Trim In': strain.trimmingInCompleted ? 'Complete' : strain.trimmingIn > 0 ? `${strain.trimmingIn.toFixed(2)} ${strain.weightUnit === 'lb' ? 'lbs' : 'g'}` : '-',
      'Bagging In': strain.baggingInCompleted ? 'Complete' : strain.baggingIn > 0 ? `${strain.baggingIn.toFixed(2)} ${strain.weightUnit === 'lb' ? 'lbs' : 'g'}` : '-',
      'Final Audit': strain.finalAuditCompleted ? 'Complete' : strain.finalAudit > 0 ? `${strain.finalAudit.toFixed(2)} ${strain.weightUnit === 'lb' ? 'lbs' : 'g'}` : '-',
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Strain Stage Report');

    const colWidths = [
      { wch: 25 },
      { wch: 15 },
      { wch: 15 },
      { wch: 18 },
      { wch: 15 },
      { wch: 15 },
      { wch: 15 },
    ];
    ws['!cols'] = colWidths;

    XLSX.writeFile(wb, `Strain_Stage_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  if (selectedStage) {
    const details = getStageDetails(selectedStage);
    const groupedByWO = new Map<string, StageDetail[]>();

    details.forEach(detail => {
      if (!groupedByWO.has(detail.workOrderName)) {
        groupedByWO.set(detail.workOrderName, []);
      }
      groupedByWO.get(detail.workOrderName)!.push(detail);
    });

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col">
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <h2 className="text-2xl font-bold text-gray-900">
              {stageLabels[selectedStage]} - Details
            </h2>
            <button
              onClick={() => setSelectedStage(null)}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {Array.from(groupedByWO.entries()).map(([woName, woDetails]) => {
              const groupedByStrain = new Map<string, StageDetail[]>();
              woDetails.forEach(detail => {
                if (!groupedByStrain.has(detail.strainName)) {
                  groupedByStrain.set(detail.strainName, []);
                }
                groupedByStrain.get(detail.strainName)!.push(detail);
              });

              return (
                <div key={woName} className="mb-6 border border-gray-200 rounded-lg overflow-hidden">
                  <div
                    className="flex items-center justify-between p-4 bg-rose-50 cursor-pointer hover:bg-rose-100 transition-colors"
                    onClick={() => toggleStrain(woName)}
                  >
                    <div className="flex items-center gap-3">
                      {expandedStrains.has(woName) ? (
                        <ChevronDown className="w-5 h-5 text-gray-500" />
                      ) : (
                        <ChevronRight className="w-5 h-5 text-gray-500" />
                      )}
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">{woName}</h3>
                        <p className="text-sm text-gray-600">
                          Total: {woDetails.reduce((sum, d) => sum + d.weight, 0).toFixed(2)} {woDetails[0]?.weightUnit === 'lb' ? 'lbs' : 'g'} • {groupedByStrain.size} strain{groupedByStrain.size !== 1 ? 's' : ''}
                        </p>
                      </div>
                    </div>
                  </div>

                  {expandedStrains.has(woName) && (
                    <div className="bg-white">
                      {Array.from(groupedByStrain.entries()).map(([strainName, strainDetails]) => (
                        <div key={strainName} className="border-b border-gray-200 last:border-b-0">
                          <div className="bg-gray-50 px-4 py-2">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-semibold text-gray-900">{strainName}</span>
                              <span className="text-sm text-gray-600">
                                {strainDetails.reduce((sum, d) => sum + d.weight, 0).toFixed(2)} {strainDetails[0]?.weightUnit === 'lb' ? 'lbs' : 'g'}
                              </span>
                            </div>
                          </div>
                          <table className="w-full">
                            <thead className="bg-gray-100 border-b border-gray-200">
                              <tr>
                                <th className="text-left py-2 px-4 text-xs font-semibold text-gray-600">Package Tag</th>
                                <th className="text-right py-2 px-4 text-xs font-semibold text-gray-600">Weight</th>
                              </tr>
                            </thead>
                            <tbody>
                              {strainDetails.map((detail, idx) => (
                                <tr key={idx} className="border-b border-gray-100 last:border-b-0 hover:bg-gray-50 transition-colors">
                                  <td className="py-2 px-4 text-sm text-gray-600">{detail.packageTag || '-'}</td>
                                  <td className="py-2 px-4 text-sm text-gray-900 text-right font-medium">
                                    {detail.weight.toFixed(2)} {detail.weightUnit === 'lb' ? 'lbs' : 'g'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="p-4 border-t border-gray-200">
            <button
              onClick={() => setSelectedStage(null)}
              className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition-colors"
            >
              Back to Summary
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-7xl w-full max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-2xl font-bold text-gray-900">Strain Stage Report - Active Work Orders</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="text-center py-12">
              <p className="text-gray-600 text-lg">Loading...</p>
            </div>
          ) : strainWeights.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-600 text-lg">No active strains found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b-2 border-gray-200">
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700 sticky left-0 bg-gray-50">
                      Strain
                    </th>
                    <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                        onClick={() => setSelectedStage('dryingIn')}>
                      Drying In
                    </th>
                    <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                        onClick={() => setSelectedStage('buckingIn')}>
                      Bucking In
                    </th>
                    <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                        onClick={() => setSelectedStage('machineTrimIn')}>
                      Machine Trim In
                    </th>
                    <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                        onClick={() => setSelectedStage('trimmingIn')}>
                      Hand Trim In
                    </th>
                    <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                        onClick={() => setSelectedStage('baggingIn')}>
                      Bagging In
                    </th>
                    <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-100 transition-colors"
                        onClick={() => setSelectedStage('finalAudit')}>
                      Final Audit
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {strainWeights.map((strain, idx) => (
                    <tr key={idx} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                      <td className="py-3 px-4 text-sm font-medium text-gray-900 sticky left-0 bg-white">
                        {strain.strainName}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-900 text-right">
                        {strain.dryingInCompleted ? (
                          <div className="flex items-center justify-end gap-1">
                            <Check className="w-4 h-4 text-rose-800" />
                          </div>
                        ) : strain.dryingIn > 0 ? (
                          `${strain.dryingIn.toFixed(2)} ${strain.weightUnit === 'lb' ? 'lbs' : 'g'}`
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-900 text-right">
                        {strain.buckingInCompleted ? (
                          <div className="flex items-center justify-end gap-1">
                            <Check className="w-4 h-4 text-rose-800" />
                          </div>
                        ) : strain.buckingIn > 0 ? (
                          `${strain.buckingIn.toFixed(2)} ${strain.weightUnit === 'lb' ? 'lbs' : 'g'}`
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-900 text-right">
                        {strain.machineTrimInCompleted ? (
                          <div className="flex items-center justify-end gap-1">
                            <Check className="w-4 h-4 text-rose-800" />
                          </div>
                        ) : strain.machineTrimIn > 0 ? (
                          `${strain.machineTrimIn.toFixed(2)} ${strain.weightUnit === 'lb' ? 'lbs' : 'g'}`
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-900 text-right">
                        {strain.trimmingInCompleted ? (
                          <div className="flex items-center justify-end gap-1">
                            <Check className="w-4 h-4 text-rose-800" />
                          </div>
                        ) : strain.trimmingIn > 0 ? (
                          `${strain.trimmingIn.toFixed(2)} ${strain.weightUnit === 'lb' ? 'lbs' : 'g'}`
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-900 text-right">
                        {strain.baggingInCompleted ? (
                          <div className="flex items-center justify-end gap-1">
                            <Check className="w-4 h-4 text-rose-800" />
                          </div>
                        ) : strain.baggingIn > 0 ? (
                          `${strain.baggingIn.toFixed(2)} ${strain.weightUnit === 'lb' ? 'lbs' : 'g'}`
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-900 text-right">
                        {strain.finalAuditCompleted ? (
                          <div className="flex items-center justify-end gap-1">
                            <Check className="w-4 h-4 text-rose-800" />
                          </div>
                        ) : strain.finalAudit > 0 ? (
                          `${strain.finalAudit.toFixed(2)} ${strain.weightUnit === 'lb' ? 'lbs' : 'g'}`
                        ) : (
                          '-'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-4 text-sm text-gray-500">
            <p>Click on any stage column header to view detailed breakdown by work order and strain.</p>
          </div>
        </div>

        <div className="p-4 border-t border-gray-200 flex gap-3">
          <button
            onClick={exportToExcel}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-rose-800 text-white rounded-lg font-semibold hover:bg-rose-900 transition-colors"
          >
            <FileDown className="w-5 h-5" />
            Export to Excel
          </button>
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
