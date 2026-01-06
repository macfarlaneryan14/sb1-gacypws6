import { useState, useEffect } from 'react';
import { useSupabase } from '../lib/supabase';
import { X, FileText, AlertCircle } from 'lucide-react';

interface ManifestViewerProps {
  manifestId: string;
  manifestNumber: string;
  pdfFilePath: string | null;
  onClose: () => void;
}

export default function ManifestViewer({ manifestId, manifestNumber, pdfFilePath, onClose }: ManifestViewerProps) {
  const supabase = useSupabase();
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadPdfUrl();
  }, [pdfFilePath]);

  const loadPdfUrl = async () => {
    if (!pdfFilePath) {
      setError('No PDF file available for this manifest');
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.storage
        .from('manifest-pdfs')
        .download(pdfFilePath);

      if (error) throw error;

      const url = URL.createObjectURL(data);
      setPdfUrl(url);
    } catch (err: any) {
      console.error('Error loading PDF:', err);
      setError(err.message || 'Failed to load PDF');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    return () => {
      if (pdfUrl) {
        URL.revokeObjectURL(pdfUrl);
      }
    };
  }, [pdfUrl]);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-6xl h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center">
            <FileText className="w-6 h-6 text-rose-800 mr-2" />
            <h2 className="text-xl font-semibold text-gray-900">
              Manifest {manifestNumber}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-6 h-6 text-gray-600" />
          </button>
        </div>

        <div className="flex-1 overflow-hidden">
          {loading && (
            <div className="flex items-center justify-center h-full">
              <div className="text-gray-600">Loading PDF...</div>
            </div>
          )}

          {error && (
            <div className="flex items-center justify-center h-full p-8">
              <div className="bg-red-50 border border-red-200 rounded-lg p-6 flex items-start max-w-md">
                <AlertCircle className="w-6 h-6 text-red-600 mr-3 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-red-900 font-semibold mb-1">Unable to Load PDF</h3>
                  <p className="text-red-800 text-sm">{error}</p>
                </div>
              </div>
            </div>
          )}

          {pdfUrl && !loading && !error && (
            <iframe
              src={pdfUrl}
              className="w-full h-full border-0"
              title={`Manifest ${manifestNumber}`}
            />
          )}
        </div>
      </div>
    </div>
  );
}
