import { useState, useEffect } from 'react';
import { useSupabase } from '../lib/supabase';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import * as XLSX from 'xlsx';
import type { WorkOrder, COC } from '../types';

interface WorkOrderReportProps {
  workOrder: WorkOrder;
  onBack: () => void;
}

interface COCReportData {
  coc: COC;
  intakeWeight: number;
  dryingOutWeight: number;
  stemsWeight: number;
  trimWeight: number;
  wasteWeight: number;
  aGradeWeight: number;
  bGradeWeight: number;
  variance: number;
  manifestNumber: string;
}

export default function WorkOrderReport({ workOrder, onBack }: WorkOrderReportProps) {
  const supabase = useSupabase();
  const [reportData, setReportData] = useState<COCReportData[]>([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState(workOrder.notes || '');
  const [isSavingNotes, setIsSavingNotes] = useState(false);

  useEffect(() => {
    fetchReportData();
  }, [workOrder.id]);

  const fetchReportData = async () => {
    setLoading(true);
    try {
      const { data: manifests, error: manifestError } = await supabase
        .from('manifests')
        .select('id, manifest_number')
        .eq('work_order_id', workOrder.id);

      console.log('Fetching report data for work order:', workOrder.id);
      console.log('Manifests found:', manifests?.length || 0);
      if (manifestError) console.error('Manifest error:', manifestError);

      if (!manifests || manifests.length === 0) {
        console.log('No manifests found for work order');
        setLoading(false);
        return;
      }

      const manifestIds = manifests.map(m => m.id);
      const manifestMap = new Map(manifests.map(m => [m.id, m.manifest_number]));

      console.log('Fetching COCs for manifest IDs:', manifestIds);
      const { data: cocs, error: cocsError } = await supabase
        .from('cocs')
        .select('*')
        .in('manifest_id', manifestIds)
        .eq('completed', true);

      console.log('Completed COCs found:', cocs?.length || 0);
      if (cocsError) console.error('COCs error:', cocsError);

      if (!cocs || cocs.length === 0) {
        console.log('No completed COCs found for manifests');
        setLoading(false);
        return;
      }

      const cocIds = cocs.map(c => c.id);

      const [
        { data: intakeData },
        { data: dryingOutData },
        { data: finalAuditData }
      ] = await Promise.all([
        supabase.from('intake_weights').select('*').in('coc_id', cocIds),
        supabase.from('drying_out_totes').select('*').in('coc_id', cocIds),
        supabase.from('final_audit').select('*').in('coc_id', cocIds)
      ]);

      const intakeMap = new Map<string, number>();
      intakeData?.forEach(item => {
        const current = intakeMap.get(item.coc_id) || 0;
        intakeMap.set(item.coc_id, current + item.actual_weight);
      });

      const dryingOutMap = new Map<string, number>();
      dryingOutData?.forEach(item => {
        const current = dryingOutMap.get(item.coc_id) || 0;
        dryingOutMap.set(item.coc_id, current + item.weight);
      });

      const finalAuditMap = new Map<string, any>();
      finalAuditData?.forEach(item => {
        finalAuditMap.set(item.coc_id, item);
      });

      const allCOCData: COCReportData[] = cocs.map(coc => {
        const finalAudit = finalAuditMap.get(coc.id);
        return {
          coc,
          intakeWeight: intakeMap.get(coc.id) || 0,
          dryingOutWeight: dryingOutMap.get(coc.id) || 0,
          stemsWeight: finalAudit?.stems_weight || 0,
          trimWeight: finalAudit?.trim_weight || 0,
          wasteWeight: finalAudit?.waste_weight || 0,
          aGradeWeight: finalAudit?.a_grade_weight || 0,
          bGradeWeight: finalAudit?.b_grade_weight || 0,
          variance: finalAudit?.variance_from_intake || 0,
          manifestNumber: manifestMap.get(coc.manifest_id) || '',
        };
      });

      console.log('Report data prepared:', allCOCData.length, 'COCs');
      setReportData(allCOCData);
    } catch (error) {
      console.error('Error fetching report data:', error);
    } finally {
      setLoading(false);
    }
  };

  const gramsToLbs = (grams: number) => grams / 454;

  const calculateTotals = () => {
    const totals = {
      intakeWeight: 0,
      waterWeight: 0,
      dryingOutWeight: 0,
      aGradeWeight: 0,
      bGradeWeight: 0,
      trimWeight: 0,
      stemsWeight: 0,
      wasteWeight: 0,
      variance: 0,
    };

    reportData.forEach(data => {
      totals.intakeWeight += data.intakeWeight;
      totals.waterWeight += (data.intakeWeight - data.dryingOutWeight);
      totals.dryingOutWeight += data.dryingOutWeight;
      totals.aGradeWeight += data.aGradeWeight;
      totals.bGradeWeight += data.bGradeWeight;
      totals.trimWeight += data.trimWeight;
      totals.stemsWeight += data.stemsWeight;
      totals.wasteWeight += data.wasteWeight;
      totals.variance += data.variance;
    });

    return totals;
  };

  const handlePrint = () => {
    console.log('Printing report with', reportData.length, 'COCs');
    console.log('Report data:', reportData);
    setTimeout(() => {
      const printArea = document.getElementById('print-area');
      console.log('Print area found:', !!printArea);
      console.log('Print area content length:', printArea?.innerHTML.length);
      window.print();
    }, 100);
  };

  const handleExportToExcel = () => {
    const wb = XLSX.utils.book_new();

    const summaryData = [
      ['WORK ORDER REPORT'],
      [],
      ['Project Summary'],
      ['Work Order:', workOrder.name],
      ['Facility:', workOrder.facility],
      [],
      ['Total Gross Weight (lbs):', gramsToLbs(totals.intakeWeight).toFixed(2)],
      ['Total Bud (lbs):', gramsToLbs(totals.aGradeWeight + totals.bGradeWeight).toFixed(2)],
      ['Overall Bud Return (%):', overallBudReturn.toFixed(1) + '%'],
      [],
    ];

    const ratiosHeader = ['Strain', 'Intake Weight'];
    if (hasDrying) {
      ratiosHeader.push('Water Weight', 'Dried Weight Ratio');
    }
    ratiosHeader.push('Gross (Dry Weight)', 'Bud', 'Smalls', 'Trim', 'Stem', 'Waste', 'Variance');

    const ratiosData = reportData.map((data) => {
      const dataBaseWeight = data.coc.services?.includes('drying') ? data.dryingOutWeight : data.intakeWeight;
      const row: any[] = [data.coc.strain_name, '100%'];

      if (hasDrying) {
        if (data.coc.services?.includes('drying')) {
          row.push(
            ((data.intakeWeight - data.dryingOutWeight) / data.intakeWeight * 100).toFixed(0) + '%',
            (data.dryingOutWeight / data.intakeWeight * 100).toFixed(0) + '%'
          );
        } else {
          row.push('-', '-');
        }
      }

      row.push(
        '100.0%',
        (data.aGradeWeight / dataBaseWeight * 100).toFixed(1) + '%',
        (data.bGradeWeight / dataBaseWeight * 100).toFixed(1) + '%',
        (data.trimWeight / dataBaseWeight * 100).toFixed(1) + '%',
        (data.stemsWeight / dataBaseWeight * 100).toFixed(1) + '%',
        (data.wasteWeight / dataBaseWeight * 100).toFixed(1) + '%',
        (data.variance / dataBaseWeight * 100).toFixed(1) + '%'
      );

      return row;
    });

    const ratiosTotal: any[] = ['Weighted Average', '100%'];
    if (hasDrying) {
      ratiosTotal.push(
        (totals.waterWeight / totals.intakeWeight * 100).toFixed(0) + '%',
        (totals.dryingOutWeight / totals.intakeWeight * 100).toFixed(0) + '%'
      );
    }
    ratiosTotal.push(
      '100%',
      (totals.aGradeWeight / baseWeight * 100).toFixed(1) + '%',
      (totals.bGradeWeight / baseWeight * 100).toFixed(1) + '%',
      (totals.trimWeight / baseWeight * 100).toFixed(1) + '%',
      (totals.stemsWeight / baseWeight * 100).toFixed(1) + '%',
      (totals.wasteWeight / baseWeight * 100).toFixed(1) + '%',
      (totals.variance / baseWeight * 100).toFixed(1) + '%'
    );

    const weightsLbsHeader = ['Strain', 'Intake Weight'];
    if (hasDrying) {
      weightsLbsHeader.push('Water Weight', 'Dried Weight');
    }
    weightsLbsHeader.push('Gross (Dry Weight)', 'Bud', 'Smalls', 'Trim', 'Stem', 'Waste', 'Variance');

    const weightsLbsData = reportData.map((data) => {
      const dataBaseWeight = data.coc.services?.includes('drying') ? data.dryingOutWeight : data.intakeWeight;
      const row: any[] = [data.coc.strain_name, gramsToLbs(data.intakeWeight).toFixed(2) + ' lbs'];

      if (hasDrying) {
        if (data.coc.services?.includes('drying')) {
          row.push(
            gramsToLbs(data.intakeWeight - data.dryingOutWeight).toFixed(2) + ' lbs',
            gramsToLbs(data.dryingOutWeight).toFixed(2) + ' lbs'
          );
        } else {
          row.push('-', '-');
        }
      }

      row.push(
        gramsToLbs(dataBaseWeight).toFixed(2) + ' lbs',
        gramsToLbs(data.aGradeWeight).toFixed(2) + ' lbs',
        gramsToLbs(data.bGradeWeight).toFixed(2) + ' lbs',
        gramsToLbs(data.trimWeight).toFixed(2) + ' lbs',
        gramsToLbs(data.stemsWeight).toFixed(2) + ' lbs',
        gramsToLbs(data.wasteWeight).toFixed(2) + ' lbs',
        gramsToLbs(data.variance).toFixed(2) + ' lbs'
      );

      return row;
    });

    const weightsLbsTotal: any[] = ['Total', gramsToLbs(totals.intakeWeight).toFixed(2) + ' lbs'];
    if (hasDrying) {
      weightsLbsTotal.push(
        gramsToLbs(totals.waterWeight).toFixed(2) + ' lbs',
        gramsToLbs(totals.dryingOutWeight).toFixed(2) + ' lbs'
      );
    }
    weightsLbsTotal.push(
      gramsToLbs(baseWeight).toFixed(2) + ' lbs',
      gramsToLbs(totals.aGradeWeight).toFixed(2) + ' lbs',
      gramsToLbs(totals.bGradeWeight).toFixed(2) + ' lbs',
      gramsToLbs(totals.trimWeight).toFixed(2) + ' lbs',
      gramsToLbs(totals.stemsWeight).toFixed(2) + ' lbs',
      gramsToLbs(totals.wasteWeight).toFixed(2) + ' lbs',
      gramsToLbs(totals.variance).toFixed(2) + ' lbs'
    );

    const weightsGramsHeader = ['Strain', 'Intake Weight'];
    if (hasDrying) {
      weightsGramsHeader.push('Water Weight', 'Dried Weight');
    }
    weightsGramsHeader.push('Gross (Dry Weight)', 'Bud', 'Smalls', 'Trim', 'Stem', 'Waste', 'Variance');

    const weightsGramsData = reportData.map((data) => {
      const dataBaseWeight = data.coc.services?.includes('drying') ? data.dryingOutWeight : data.intakeWeight;
      const row: any[] = [data.coc.strain_name, data.intakeWeight.toFixed(0) + ' g'];

      if (hasDrying) {
        if (data.coc.services?.includes('drying')) {
          row.push(
            (data.intakeWeight - data.dryingOutWeight).toFixed(0) + ' g',
            data.dryingOutWeight.toFixed(0) + ' g'
          );
        } else {
          row.push('-', '-');
        }
      }

      row.push(
        dataBaseWeight.toFixed(0) + ' g',
        data.aGradeWeight.toFixed(0) + ' g',
        data.bGradeWeight.toFixed(0) + ' g',
        data.trimWeight.toFixed(0) + ' g',
        data.stemsWeight.toFixed(0) + ' g',
        data.wasteWeight.toFixed(0) + ' g',
        data.variance.toFixed(0) + ' g'
      );

      return row;
    });

    const weightsGramsTotal: any[] = ['Total', totals.intakeWeight.toFixed(0) + ' g'];
    if (hasDrying) {
      weightsGramsTotal.push(
        totals.waterWeight.toFixed(0) + ' g',
        totals.dryingOutWeight.toFixed(0) + ' g'
      );
    }
    weightsGramsTotal.push(
      baseWeight.toFixed(0) + ' g',
      totals.aGradeWeight.toFixed(0) + ' g',
      totals.bGradeWeight.toFixed(0) + ' g',
      totals.trimWeight.toFixed(0) + ' g',
      totals.stemsWeight.toFixed(0) + ' g',
      totals.wasteWeight.toFixed(0) + ' g',
      totals.variance.toFixed(0) + ' g'
    );

    const fullData = [
      ...summaryData,
      ['DETAILED RATIOS'],
      ratiosHeader,
      ...ratiosData,
      ratiosTotal,
      [],
      ['DETAILED WEIGHTS (lbs)'],
      weightsLbsHeader,
      ...weightsLbsData,
      weightsLbsTotal,
      [],
      ['DETAILED WEIGHTS (grams)'],
      weightsGramsHeader,
      ...weightsGramsData,
      weightsGramsTotal,
      [],
      ['NOTES'],
      [notes || '']
    ];

    const ws = XLSX.utils.aoa_to_sheet(fullData);

    ws['!cols'] = [
      { wch: 20 },
      { wch: 15 },
      { wch: 15 },
      { wch: 15 },
      { wch: 18 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 }
    ];

    XLSX.utils.book_append_sheet(wb, ws, 'Work Order Report');

    const fileName = `Work_Order_Report_${workOrder.name.replace(/[^a-z0-9]/gi, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  const handleSaveNotes = async () => {
    setIsSavingNotes(true);
    try {
      const { error } = await supabase
        .from('work_orders')
        .update({ notes })
        .eq('id', workOrder.id);

      if (error) {
        console.error('Supabase error saving notes:', error);
        throw error;
      }
    } catch (error) {
      console.error('Error saving notes:', error);
    } finally {
      setIsSavingNotes(false);
    }
  };

  console.log('Render - loading:', loading, 'reportData length:', reportData.length);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-rose-800 text-xl">Loading...</div>
      </div>
    );
  }

  if (reportData.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <button
          onClick={onBack}
          className="flex items-center text-rose-800 hover:text-rose-900 mb-6"
        >
          <ArrowLeft className="w-5 h-5 mr-2" />
          Back to Dashboard
        </button>
        <div className="bg-white rounded-xl shadow-md p-8 text-center">
          <p className="text-gray-600">No completed COCs found for this work order.</p>
        </div>
      </div>
    );
  }

  const totals = calculateTotals();
  const hasDrying = reportData.some(d => d.coc.services?.includes('drying'));
  const baseWeight = hasDrying ? totals.dryingOutWeight : totals.intakeWeight;
  const overallBudReturn = baseWeight > 0 ? ((totals.aGradeWeight + totals.bGradeWeight) / baseWeight) * 100 : 0;

  return (
    <>
      <style>{`
        @media print {
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
          }

          @page {
            size: letter portrait;
            margin: 0.5in;
          }

          body {
            margin: 0 !important;
            padding: 0 !important;
          }

          .no-print {
            display: none !important;
          }

          .print-only {
            display: block !important;
          }

          table {
            page-break-inside: auto;
            border-collapse: collapse !important;
          }

          tr {
            page-break-inside: avoid;
            page-break-after: auto;
          }
        }

        @media screen {
          .print-only {
            display: none;
          }
        }
      `}</style>

      <div className="no-print mb-6 flex gap-4 px-8 pt-8">
        <button
          onClick={onBack}
          className="flex items-center text-rose-800 hover:text-rose-900"
        >
          <ArrowLeft className="w-5 h-5 mr-2" />
          Back to Dashboard
        </button>
        <button
          onClick={handleExportToExcel}
          className="flex items-center gap-2 px-4 py-2 bg-rose-800 text-white rounded-lg hover:bg-rose-900 transition-colors font-semibold"
        >
          <Download className="w-5 h-5" />
          Export to Excel
        </button>
        <button
          onClick={handlePrint}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold"
        >
          <Printer className="w-5 h-5" />
          Export to PDF
        </button>
      </div>

      <div id="print-area" className="bg-white px-8 py-6" style={{ background: 'white', padding: '1.5rem' }}>
        <div className="bg-gray-900 text-white px-6 py-4 mb-6" style={{ background: '#1a1a1a', color: 'white', padding: '1rem 1.5rem', marginBottom: '1.5rem' }}>
          <h1 className="text-2xl font-bold text-center" style={{ fontSize: '1.5rem', fontWeight: 'bold', textAlign: 'center' }}>WORK ORDER REPORT</h1>
        </div>

        <div className="bg-gray-200 px-6 py-3 mb-6" style={{ background: '#e5e5e5', padding: '0.75rem 1.5rem', marginBottom: '1.5rem' }}>
          <h2 className="text-xl font-bold" style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>PROJECT SUMMARY</h2>
          <p className="text-sm text-gray-700" style={{ fontSize: '0.875rem', color: '#374151' }}>{workOrder.name} - {workOrder.facility}</p>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', marginBottom: '1rem' }}>
          <div className="bg-amber-200 text-center py-4 border-2 border-black" style={{ background: '#fde68a', textAlign: 'center', padding: '1rem', border: '2px solid black' }}>
            <div className="text-sm font-bold mb-2" style={{ fontSize: '0.875rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>TOTAL GROSS WEIGHT</div>
            <div className="text-3xl font-bold" style={{ fontSize: '1.875rem', fontWeight: 'bold' }}>{gramsToLbs(totals.intakeWeight).toFixed(2)} lbs</div>
          </div>
          <div className="bg-amber-200 text-center py-4 border-2 border-black" style={{ background: '#fde68a', textAlign: 'center', padding: '1rem', border: '2px solid black' }}>
            <div className="text-sm font-bold mb-2" style={{ fontSize: '0.875rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>TOTAL BUD</div>
            <div className="text-3xl font-bold" style={{ fontSize: '1.875rem', fontWeight: 'bold' }}>{gramsToLbs(totals.aGradeWeight + totals.bGradeWeight).toFixed(2)} LB</div>
          </div>
          <div className="bg-amber-200 text-center py-4 border-2 border-black" style={{ background: '#fde68a', textAlign: 'center', padding: '1rem', border: '2px solid black' }}>
            <div className="text-sm font-bold mb-2" style={{ fontSize: '0.875rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>OVERALL BUD RETURN</div>
            <div className="text-3xl font-bold" style={{ fontSize: '1.875rem', fontWeight: 'bold' }}>{overallBudReturn.toFixed(1)}%</div>
          </div>
        </div>

        <div className="bg-slate-700 text-white px-4 py-2 mb-4" style={{ background: '#334155', color: 'white', padding: '0.5rem 1rem', marginBottom: '1rem' }}>
          <h3 className="font-bold" style={{ fontWeight: 'bold' }}>WEIGHTS & RATIOS BY STRAIN</h3>
        </div>

        <div className="flex gap-2 justify-end mb-2 text-xs">
          <div className="flex items-center gap-1">
            <span className="inline-block w-4 h-4 bg-amber-300 border border-gray-400"></span>
            <span>Bud</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="inline-block w-4 h-4 bg-sky-300 border border-gray-400"></span>
            <span>Smalls</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="inline-block w-4 h-4 bg-sky-500 border border-gray-400"></span>
            <span>Trim</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="inline-block w-4 h-4 bg-sky-700 border border-gray-400"></span>
            <span>Stem</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="inline-block w-4 h-4 bg-red-600 border border-gray-400"></span>
            <span>Waste</span>
          </div>
        </div>

        <div className="mb-4" style={{ minHeight: '240px' }}>
          <div className="flex items-end gap-2 pl-2 pb-4" style={{ minHeight: '220px' }}>
            {reportData.map((data) => {
              const dataBaseWeight = data.coc.services?.includes('drying') ? data.dryingOutWeight : data.intakeWeight;
              const budLbs = gramsToLbs(data.aGradeWeight);
              const smallsLbs = gramsToLbs(data.bGradeWeight);
              const trimLbs = gramsToLbs(data.trimWeight);
              const stemLbs = gramsToLbs(data.stemsWeight);
              const wasteLbs = gramsToLbs(data.wasteWeight);
              const totalLbs = budLbs + smallsLbs + trimLbs + stemLbs + wasteLbs;

              const budPct = (data.aGradeWeight / dataBaseWeight) * 100;
              const smallsPct = (data.bGradeWeight / dataBaseWeight) * 100;
              const trimPct = (data.trimWeight / dataBaseWeight) * 100;
              const stemPct = (data.stemsWeight / dataBaseWeight) * 100;
              const wastePct = (data.wasteWeight / dataBaseWeight) * 100;

              const maxTotal = Math.max(...reportData.map(d =>
                gramsToLbs(d.aGradeWeight) + gramsToLbs(d.bGradeWeight) +
                gramsToLbs(d.trimWeight) + gramsToLbs(d.stemsWeight) + gramsToLbs(d.wasteWeight)
              ));

              const chartHeight = 190;
              const barHeightPx = (totalLbs / maxTotal) * chartHeight;

              return (
                <div key={data.coc.id} className="flex-1 flex flex-col items-center" style={{ minHeight: '220px' }}>
                  <div className="w-full flex flex-col justify-end" style={{ height: `${chartHeight}px` }}>
                    <div className="w-full flex flex-col-reverse" style={{ height: `${barHeightPx}px`, minHeight: '40px' }}>
                      {budLbs > 0 && (
                        <div
                          className="bg-amber-300 w-full flex items-center justify-center text-xs font-bold"
                          style={{ height: `${(budLbs / totalLbs) * 100}%`, minHeight: '20px' }}
                        >
                          <span className="text-gray-900">{budLbs.toFixed(1)} lb ({budPct.toFixed(1)}%)</span>
                        </div>
                      )}
                      {smallsLbs > 0 && (
                        <div
                          className="bg-sky-300 w-full flex items-center justify-center text-xs font-bold"
                          style={{ height: `${(smallsLbs / totalLbs) * 100}%`, minHeight: '20px' }}
                        >
                          <span className="text-gray-900">{smallsLbs.toFixed(1)} lb ({smallsPct.toFixed(1)}%)</span>
                        </div>
                      )}
                      {trimLbs > 0 && (
                        <div
                          className="bg-sky-500 w-full flex items-center justify-center text-xs font-bold text-white"
                          style={{ height: `${(trimLbs / totalLbs) * 100}%`, minHeight: '20px' }}
                        >
                          <span>{trimLbs.toFixed(1)} lb ({trimPct.toFixed(1)}%)</span>
                        </div>
                      )}
                      {stemLbs > 0 && (
                        <div
                          className="bg-sky-700 w-full flex items-center justify-center text-xs font-bold text-white"
                          style={{ height: `${(stemLbs / totalLbs) * 100}%`, minHeight: '20px' }}
                        >
                          <span>{stemLbs.toFixed(1)} lb ({stemPct.toFixed(1)}%)</span>
                        </div>
                      )}
                      {wasteLbs > 0 && (
                        <div
                          className="bg-red-600 w-full flex items-center justify-center text-xs font-bold text-white"
                          style={{ height: `${(wasteLbs / totalLbs) * 100}%`, minHeight: '20px' }}
                        >
                          <span>{wasteLbs.toFixed(1)} lb ({wastePct.toFixed(1)}%)</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 text-xs font-semibold text-center leading-tight max-w-full break-words px-1">
                    {data.coc.strain_name}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ pageBreakBefore: 'always' }}></div>

        <div className="bg-gray-200 px-6 py-3 mb-4">
          <h2 className="text-xl font-bold">DETAILED RATIOS</h2>
        </div>

        <div className="overflow-x-auto mb-8">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-700 text-white">
                <th className="border border-gray-300 px-2 py-2 text-left">Strain</th>
                <th className="border border-gray-300 px-2 py-2">Intake Weight</th>
                {hasDrying && (
                  <>
                    <th className="border border-gray-300 px-2 py-2">Water Weight</th>
                    <th className="border border-gray-300 px-2 py-2">Dried Weight Ratio</th>
                  </>
                )}
                <th className="border border-gray-300 px-2 py-2">Gross (Dry Weight)</th>
                <th className="border border-gray-300 px-2 py-2">Bud</th>
                <th className="border border-gray-300 px-2 py-2">Smalls</th>
                <th className="border border-gray-300 px-2 py-2">Trim</th>
                <th className="border border-gray-300 px-2 py-2">Stem</th>
                <th className="border border-gray-300 px-2 py-2">Waste</th>
                <th className="border border-gray-300 px-2 py-2">Variance</th>
              </tr>
            </thead>
            <tbody>
              {reportData.map((data) => {
                const dataBaseWeight = data.coc.services?.includes('drying') ? data.dryingOutWeight : data.intakeWeight;
                return (
                  <tr key={data.coc.id}>
                    <td className="border border-gray-300 px-2 py-2 font-semibold">{data.coc.strain_name}</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">100%</td>
                    {hasDrying && (
                      <>
                        <td className="border border-gray-300 px-2 py-2 text-center">
                          {data.coc.services?.includes('drying') ? ((data.intakeWeight - data.dryingOutWeight) / data.intakeWeight * 100).toFixed(0) : '-'}%
                        </td>
                        <td className="border border-gray-300 px-2 py-2 text-center">
                          {data.coc.services?.includes('drying') ? (data.dryingOutWeight / data.intakeWeight * 100).toFixed(0) : '-'}%
                        </td>
                      </>
                    )}
                    <td className="border border-gray-300 px-2 py-2 text-center">100.0%</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{(data.aGradeWeight / dataBaseWeight * 100).toFixed(1)}%</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{(data.bGradeWeight / dataBaseWeight * 100).toFixed(1)}%</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{(data.trimWeight / dataBaseWeight * 100).toFixed(1)}%</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{(data.stemsWeight / dataBaseWeight * 100).toFixed(1)}%</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{(data.wasteWeight / dataBaseWeight * 100).toFixed(1)}%</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{(data.variance / dataBaseWeight * 100).toFixed(1)}%</td>
                  </tr>
                );
              })}
              <tr className="bg-gray-200 font-bold">
                <td className="border border-gray-300 px-2 py-2">Weighted Average</td>
                <td className="border border-gray-300 px-2 py-2 text-center">100%</td>
                {hasDrying && (
                  <>
                    <td className="border border-gray-300 px-2 py-2 text-center">{(totals.waterWeight / totals.intakeWeight * 100).toFixed(0)}%</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{(totals.dryingOutWeight / totals.intakeWeight * 100).toFixed(0)}%</td>
                  </>
                )}
                <td className="border border-gray-300 px-2 py-2 text-center">100%</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{(totals.aGradeWeight / baseWeight * 100).toFixed(1)}%</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{(totals.bGradeWeight / baseWeight * 100).toFixed(1)}%</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{(totals.trimWeight / baseWeight * 100).toFixed(1)}%</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{(totals.stemsWeight / baseWeight * 100).toFixed(1)}%</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{(totals.wasteWeight / baseWeight * 100).toFixed(1)}%</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{(totals.variance / baseWeight * 100).toFixed(1)}%</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="bg-gray-200 px-6 py-3 mb-4">
          <h2 className="text-xl font-bold">DETAILED WEIGHTS (lbs)</h2>
        </div>

        <div className="overflow-x-auto mb-8">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-700 text-white">
                <th className="border border-gray-300 px-2 py-2 text-left">Strain</th>
                <th className="border border-gray-300 px-2 py-2">Intake Weight</th>
                {hasDrying && (
                  <>
                    <th className="border border-gray-300 px-2 py-2">Water Weight</th>
                    <th className="border border-gray-300 px-2 py-2">Dried Weight</th>
                  </>
                )}
                <th className="border border-gray-300 px-2 py-2">Gross (Dry Weight)</th>
                <th className="border border-gray-300 px-2 py-2">Bud</th>
                <th className="border border-gray-300 px-2 py-2">Smalls</th>
                <th className="border border-gray-300 px-2 py-2">Trim</th>
                <th className="border border-gray-300 px-2 py-2">Stem</th>
                <th className="border border-gray-300 px-2 py-2">Waste</th>
                <th className="border border-gray-300 px-2 py-2">Variance</th>
              </tr>
            </thead>
            <tbody>
              {reportData.map((data) => {
                const dataBaseWeight = data.coc.services?.includes('drying') ? data.dryingOutWeight : data.intakeWeight;
                return (
                  <tr key={data.coc.id}>
                    <td className="border border-gray-300 px-2 py-2 font-semibold">{data.coc.strain_name}</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(data.intakeWeight).toFixed(2)} lbs</td>
                    {hasDrying && (
                      <>
                        <td className="border border-gray-300 px-2 py-2 text-center">
                          {data.coc.services?.includes('drying') ? gramsToLbs(data.intakeWeight - data.dryingOutWeight).toFixed(2) : '-'} lbs
                        </td>
                        <td className="border border-gray-300 px-2 py-2 text-center">
                          {data.coc.services?.includes('drying') ? gramsToLbs(data.dryingOutWeight).toFixed(2) : '-'} lbs
                        </td>
                      </>
                    )}
                    <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(dataBaseWeight).toFixed(2)} lbs</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(data.aGradeWeight).toFixed(2)} lbs</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(data.bGradeWeight).toFixed(2)} lbs</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(data.trimWeight).toFixed(2)} lbs</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(data.stemsWeight).toFixed(2)} lbs</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(data.wasteWeight).toFixed(2)} lbs</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(data.variance).toFixed(2)} lbs</td>
                  </tr>
                );
              })}
              <tr className="bg-gray-200 font-bold">
                <td className="border border-gray-300 px-2 py-2">Total</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(totals.intakeWeight).toFixed(2)} lbs</td>
                {hasDrying && (
                  <>
                    <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(totals.waterWeight).toFixed(2)} lbs</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(totals.dryingOutWeight).toFixed(2)} lbs</td>
                  </>
                )}
                <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(baseWeight).toFixed(2)} lbs</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(totals.aGradeWeight).toFixed(2)} lbs</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(totals.bGradeWeight).toFixed(2)} lbs</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(totals.trimWeight).toFixed(2)} lbs</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(totals.stemsWeight).toFixed(2)} lbs</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(totals.wasteWeight).toFixed(2)} lbs</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{gramsToLbs(totals.variance).toFixed(2)} lbs</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="bg-gray-200 px-6 py-3 mb-4">
          <h2 className="text-xl font-bold">DETAILED WEIGHTS (grams)</h2>
        </div>

        <div className="overflow-x-auto mb-8">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-700 text-white">
                <th className="border border-gray-300 px-2 py-2 text-left">Strain</th>
                <th className="border border-gray-300 px-2 py-2">Intake Weight</th>
                {hasDrying && (
                  <>
                    <th className="border border-gray-300 px-2 py-2">Water Weight</th>
                    <th className="border border-gray-300 px-2 py-2">Dried Weight</th>
                  </>
                )}
                <th className="border border-gray-300 px-2 py-2">Gross (Dry Weight)</th>
                <th className="border border-gray-300 px-2 py-2">Bud</th>
                <th className="border border-gray-300 px-2 py-2">Smalls</th>
                <th className="border border-gray-300 px-2 py-2">Trim</th>
                <th className="border border-gray-300 px-2 py-2">Stem</th>
                <th className="border border-gray-300 px-2 py-2">Waste</th>
                <th className="border border-gray-300 px-2 py-2">Variance</th>
              </tr>
            </thead>
            <tbody>
              {reportData.map((data) => {
                const dataBaseWeight = data.coc.services?.includes('drying') ? data.dryingOutWeight : data.intakeWeight;
                return (
                  <tr key={data.coc.id}>
                    <td className="border border-gray-300 px-2 py-2 font-semibold">{data.coc.strain_name}</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{data.intakeWeight.toFixed(0)} g</td>
                    {hasDrying && (
                      <>
                        <td className="border border-gray-300 px-2 py-2 text-center">
                          {data.coc.services?.includes('drying') ? (data.intakeWeight - data.dryingOutWeight).toFixed(0) : '-'} g
                        </td>
                        <td className="border border-gray-300 px-2 py-2 text-center">
                          {data.coc.services?.includes('drying') ? data.dryingOutWeight.toFixed(0) : '-'} g
                        </td>
                      </>
                    )}
                    <td className="border border-gray-300 px-2 py-2 text-center">{dataBaseWeight.toFixed(0)} g</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{data.aGradeWeight.toFixed(0)} g</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{data.bGradeWeight.toFixed(0)} g</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{data.trimWeight.toFixed(0)} g</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{data.stemsWeight.toFixed(0)} g</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{data.wasteWeight.toFixed(0)} g</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{data.variance.toFixed(0)} g</td>
                  </tr>
                );
              })}
              <tr className="bg-gray-200 font-bold">
                <td className="border border-gray-300 px-2 py-2">Total</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{totals.intakeWeight.toFixed(0)} g</td>
                {hasDrying && (
                  <>
                    <td className="border border-gray-300 px-2 py-2 text-center">{totals.waterWeight.toFixed(0)} g</td>
                    <td className="border border-gray-300 px-2 py-2 text-center">{totals.dryingOutWeight.toFixed(0)} g</td>
                  </>
                )}
                <td className="border border-gray-300 px-2 py-2 text-center">{baseWeight.toFixed(0)} g</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{totals.aGradeWeight.toFixed(0)} g</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{totals.bGradeWeight.toFixed(0)} g</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{totals.trimWeight.toFixed(0)} g</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{totals.stemsWeight.toFixed(0)} g</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{totals.wasteWeight.toFixed(0)} g</td>
                <td className="border border-gray-300 px-2 py-2 text-center">{totals.variance.toFixed(0)} g</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="bg-gray-200 px-6 py-2 mb-2">
          <h2 className="text-xl font-bold">NOTES</h2>
        </div>
        <div className="border border-gray-300 p-4 min-h-32">
          <div className="no-print">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={handleSaveNotes}
              className="w-full min-h-24 p-2 border border-gray-300 rounded focus:ring-2 focus:ring-rose-500 focus:border-transparent resize-vertical"
              placeholder="Add notes for this work order..."
            />
            {isSavingNotes && (
              <p className="text-sm text-gray-500 mt-1">Saving...</p>
            )}
          </div>
          <div className="print-only whitespace-pre-wrap text-xs">
            {notes}
          </div>
        </div>
      </div>
    </>
  );
}
