import { useEffect, useRef } from 'react';
import { ArrowLeft, Printer, Download } from 'lucide-react';
import JsBarcode from 'jsbarcode';
import type { COC } from '../types';

interface PrintLabelsProps {
  cocs: COC[];
  workOrderName: string;
  onBack: () => void;
}

export default function PrintLabels({ cocs, workOrderName, onBack }: PrintLabelsProps) {
  const barcodeRefs = useRef<{ [key: string]: SVGSVGElement | null }>({});

  console.log('PrintLabels props:', { cocs, workOrderName });

  useEffect(() => {
    cocs.forEach((coc) => {
      if (coc.package_tag && barcodeRefs.current[coc.id]) {
        try {
          JsBarcode(barcodeRefs.current[coc.id], coc.package_tag, {
            format: 'CODE128',
            width: 1.5,
            height: 50,
            displayValue: false,
            margin: 0,
          });
        } catch (error) {
          console.error('Error generating barcode for', coc.package_tag, error);
        }
      }
    });
  }, [cocs]);

  const generateZPL = (coc: COC) => {
    const labelCode = coc.label_code || coc.strain_name;
    const packageTag = coc.package_tag || '';
    const woName = workOrderName || 'UNNAMED';

    // Calculate font size based on work order name length
    // Max width available is ~700 dots, scale down if needed
    const woLength = woName.length;
    let woFontHeight = 70;
    let woFontWidth = 70;

    if (woLength > 15) {
      woFontHeight = 50;
      woFontWidth = 50;
    }
    if (woLength > 20) {
      woFontHeight = 40;
      woFontWidth = 40;
    }

    // ZPL for 4x4 inch label (203 DPI = 812 dots x 812 dots)
    // Note: Using ^CI28 for UTF-8 encoding support
    return `^XA
^CI28
^PW812
^LL812
^FO50,40^A0N,50,50^FDTRIMCO^FS
^FO50,120^A0N,${woFontHeight},${woFontWidth}^FD${woName}^FS
^FO50,230^A0N,60,60^FD${labelCode}^FS
^FO50,330^GB250,150,3^FS
^FO330,330^GB250,150,3^FS
^FO100,520^BY2^BCN,80,N,N,N^FD${packageTag}^FS
^FO100,620^A0N,25,25^FD${packageTag}^FS
^XZ`;
  };

  const handlePrintZPL = (coc: COC) => {
    const zpl = generateZPL(coc);
    console.log('Generated ZPL:', zpl);
    console.log('Work Order Name:', workOrderName);

    // Create a blob and download as .zpl file
    const blob = new Blob([zpl], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `label_${coc.label_code || coc.strain_name}_${Date.now()}.zpl`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const handlePrintAllZPL = () => {
    let allZPL = '';
    cocs.forEach((coc) => {
      allZPL += generateZPL(coc) + '\n';
    });

    const blob = new Blob([allZPL], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `labels_${workOrderName}_${Date.now()}.zpl`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div>
      <div className="no-print bg-white rounded-xl shadow-md p-6 mb-6">
        <div className="flex items-center justify-between">
          <button
            onClick={onBack}
            className="flex items-center text-gray-600 hover:text-gray-900 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back to Dashboard
          </button>
          <div className="flex gap-3">
            <button
              onClick={handlePrintAllZPL}
              className="flex items-center px-6 py-3 bg-slate-700 text-white rounded-lg font-semibold hover:bg-slate-800 transition-colors"
            >
              <Download className="w-5 h-5 mr-2" />
              Download All ZPL
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center px-6 py-3 bg-rose-800 text-white rounded-lg font-semibold hover:bg-rose-900 transition-colors"
            >
              <Printer className="w-5 h-5 mr-2" />
              Print Preview
            </button>
          </div>
        </div>
        <div className="mt-4 text-sm text-gray-600">
          <p className="font-medium mb-2">For Zebra Printers:</p>
          <ol className="list-decimal list-inside space-y-1">
            <li>Click "Download All ZPL" or individual "Download ZPL" buttons to get the ZPL file</li>
            <li>Send the .zpl file directly to your Zebra printer using your printer software</li>
            <li>Alternatively, use "Print Preview" for standard printing</li>
          </ol>
        </div>
      </div>

      <div className="no-print space-y-4 mb-6">
        {cocs.map((coc) => (
          <div key={coc.id} className="bg-white rounded-lg shadow-md p-4 flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-gray-900">{coc.label_code || coc.strain_name}</h3>
              <p className="text-sm text-gray-600">Package: {coc.package_tag || 'N/A'}</p>
            </div>
            <button
              onClick={() => handlePrintZPL(coc)}
              className="flex items-center px-4 py-2 bg-slate-700 text-white rounded-lg font-semibold hover:bg-slate-800 transition-colors"
            >
              <Download className="w-4 h-4 mr-2" />
              Download ZPL
            </button>
          </div>
        ))}
      </div>

      <div className="print-container">
        {cocs.map((coc) => {
          const woLength = workOrderName.length;
          let woFontSize = '36px';
          if (woLength > 12) woFontSize = '30px';
          if (woLength > 15) woFontSize = '24px';
          if (woLength > 20) woFontSize = '20px';

          return (
            <div key={coc.id} className="label-page">
              <div className="label">
                <div className="label-header">TRIMCO</div>
                <div className="label-wo" style={{ fontSize: woFontSize }}>{workOrderName}</div>
                <div className="label-code">{coc.label_code || coc.strain_name}</div>

              <div className="label-boxes">
                <div className="label-box"></div>
                <div className="label-box"></div>
              </div>

                {coc.package_tag && (
                  <div className="label-barcode-container">
                    <svg
                      ref={(el) => (barcodeRefs.current[coc.id] = el)}
                      className="label-barcode"
                    ></svg>
                    <div className="label-package-tag">{coc.package_tag}</div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .print-container,
          .print-container * {
            visibility: visible;
          }
          .print-container {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
          .no-print {
            display: none !important;
          }
        }

        .label-page {
          page-break-after: always;
          width: 4in;
          height: 4in;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 1rem;
          background: white;
          border: 1px solid #e5e7eb;
        }

        @media print {
          .label-page {
            border: none;
            margin: 0;
            page-break-after: always;
          }
        }

        .label {
          width: 100%;
          height: 100%;
          padding: 0.5in;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
        }

        .label-header {
          font-size: 32px;
          font-weight: bold;
          font-style: italic;
          margin-bottom: 8px;
          letter-spacing: 2px;
          color: #000;
        }

        .label-wo {
          font-size: 36px;
          font-weight: bold;
          margin-bottom: 4px;
          letter-spacing: 1px;
          width: 100%;
          color: #000;
          white-space: nowrap;
          overflow: visible;
        }

        .label-code {
          font-size: 36px;
          font-weight: bold;
          margin-bottom: 16px;
          letter-spacing: 1px;
          color: #000;
        }

        .label-boxes {
          display: flex;
          gap: 16px;
          margin-bottom: 16px;
        }

        .label-box {
          width: 100px;
          height: 80px;
          border: 2px solid #000;
        }

        .label-barcode-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          margin-top: auto;
        }

        .label-barcode {
          max-width: 100%;
          height: auto;
        }

        .label-package-tag {
          font-size: 14px;
          font-weight: bold;
          margin-top: 4px;
          letter-spacing: 0.5px;
        }
      `}</style>
    </div>
  );
}
