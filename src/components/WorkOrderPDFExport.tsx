import React, { useEffect, useState } from 'react';
import { useSupabase } from '../lib/supabase';
import { WorkOrder, COC } from '../types';
import { FileDown, X, Loader2, FileSpreadsheet } from 'lucide-react';
import * as XLSX from 'xlsx';

interface WorkOrderPDFExportProps {
  workOrder: WorkOrder;
  onClose: () => void;
}

const serviceLabels: Record<string, string> = {
  intake: 'Intake',
  drying: 'Drying',
  drying_out: 'Drying Out',
  bucking: 'Bucking',
  machine_trim: 'Machine Trim',
  hand_trim: 'Hand Trim',
  bagging: 'Bagging',
  final_audit: 'Final Audit',
};

export function WorkOrderPDFExport({ workOrder, onClose }: WorkOrderPDFExportProps) {
  const supabase = useSupabase();
  const [cocs, setCocs] = useState<COC[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    loadCOCs();
  }, [workOrder.id]);

  async function loadCOCs() {
    try {
      setLoading(true);
      setError(null);

      const { data: manifestData, error: manifestError } = await supabase
        .from('manifests')
        .select('id')
        .eq('work_order_id', workOrder.id);

      if (manifestError) throw manifestError;

      if (!manifestData || manifestData.length === 0) {
        setCocs([]);
        setLoading(false);
        return;
      }

      const manifestIds = manifestData.map(m => m.id);

      const { data: cocsData, error: cocsError } = await supabase
        .from('cocs')
        .select('*')
        .in('manifest_id', manifestIds)
        .order('strain_name');

      if (cocsError) throw cocsError;

      const uniqueCocs = Array.from(
        new Map((cocsData || []).map(coc => [coc.id, coc])).values()
      );

      setCocs(uniqueCocs);
    } catch (err) {
      console.error('Error loading COCs:', err);
      setError(err instanceof Error ? err.message : 'Failed to load strains');
    } finally {
      setLoading(false);
    }
  }

  function handlePrint() {
    setIsExporting(true);
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        setIsExporting(false);
      }, 100);
    }, 100);
  }

  function handleExportToExcel() {
    const wb = XLSX.utils.book_new();

    const data = [
      ['WORK ORDER'],
      [],
      [workOrder.name],
      ['Facility:', workOrder.facility || '-'],
      [],
      ['Strain Name', 'Package Tag', 'Services'],
    ];

    cocs.forEach((coc) => {
      const services = coc.services && coc.services.length > 0
        ? coc.services.map(service => serviceLabels[service] || service).join(', ')
        : 'No services';

      data.push([
        coc.strain_name,
        coc.package_tag || '-',
        services,
      ]);
    });

    const ws = XLSX.utils.aoa_to_sheet(data);

    ws['!cols'] = [
      { wch: 30 },
      { wch: 20 },
      { wch: 50 },
    ];

    XLSX.utils.book_append_sheet(wb, ws, 'Work Order');

    const fileName = `Work_Order_${workOrder.name.replace(/[^a-z0-9]/gi, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(wb, fileName);
    onClose();
  }

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-lg p-8 max-w-4xl w-full">
          <div className="flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-lg p-8 max-w-4xl w-full">
          <div className="text-red-600 mb-4">Error: {error}</div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {!isExporting && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-4xl w-full max-h-[90vh] overflow-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold">Work Order Export</h2>
              <button
                onClick={onClose}
                className="p-2 hover:bg-gray-100 rounded"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="mb-6 p-4 bg-gray-50 rounded">
              <div className="text-sm text-gray-600 mb-2">Preview</div>
              <div className="text-lg font-semibold">{workOrder.name}</div>
              <div className="text-sm text-gray-600">
                {cocs.length} {cocs.length === 1 ? 'strain' : 'strains'}
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleExportToExcel}
                className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                <FileSpreadsheet className="w-5 h-5" />
                Export as Excel
              </button>
              <button
                onClick={handlePrint}
                className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <FileDown className="w-5 h-5" />
                Export as PDF
              </button>
              <button
                onClick={onClose}
                className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {isExporting && (
        <div className="print-content fixed inset-0 bg-white p-8 z-[9999]">
          <div className="max-w-4xl mx-auto">
            <div className="mb-8">
              <h1 className="text-3xl font-bold mb-4">{workOrder.name}</h1>
            </div>

            {cocs.length === 0 ? (
              <div className="text-gray-500 text-center py-8">
                No strains found in this work order
              </div>
            ) : (
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b-2 border-gray-800">
                    <th className="text-left py-3 px-4 font-bold">Strain Name</th>
                    <th className="text-left py-3 px-4 font-bold">Package Tag</th>
                    <th className="text-left py-3 px-4 font-bold">Services</th>
                  </tr>
                </thead>
                <tbody>
                  {cocs.map((coc, index) => (
                    <tr
                      key={coc.id}
                      className="border-b border-gray-300"
                    >
                      <td className="py-3 px-4">{coc.strain_name}</td>
                      <td className="py-3 px-4">{coc.package_tag || '-'}</td>
                      <td className="py-3 px-4">
                        {coc.services && coc.services.length > 0 ? (
                          <div className="flex flex-col gap-1">
                            {coc.services.map((service, idx) => (
                              <div key={idx}>
                                • {serviceLabels[service] || service}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-gray-400">No services</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </>
  );
}
