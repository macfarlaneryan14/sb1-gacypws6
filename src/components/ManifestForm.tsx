import { useState, useRef, useEffect } from 'react';
import { useSupabase } from '../lib/supabase';
import { useEnvironment } from '../lib/EnvironmentContext';
import { Upload, FileText, Save, CreditCard as Edit3, Plus, Trash2, FolderOpen } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import ServiceSelector from './ServiceSelector';
import type { Service } from '../types';

interface StrainEntry {
  name: string;
  weight: string;
  weightUnit?: 'lb' | 'g';
  packageId?: string;
  packageTag?: string;
  labelCode?: string;
  services: Service[];
}

interface ParsedManifestData {
  manifestNumber: string;
  receivedDate: string;
  originatingEntity: string;
  originatingLicense: string;
  strains: StrainEntry[];
}

interface ManifestEntry extends ParsedManifestData {
  file?: File;
  notes: string;
}

interface ManifestFormProps {
  onComplete: () => void;
}

export default function ManifestForm({ onComplete }: ManifestFormProps) {
  const supabase = useSupabase();
  const { environment } = useEnvironment();
  const [uploadMethod, setUploadMethod] = useState<'pdf' | 'manual'>('pdf');
  const [workOrderName, setWorkOrderName] = useState('');
  const [facility, setFacility] = useState<'Lancaster' | 'Salinas'>('Salinas');
  const [dueDate, setDueDate] = useState('');
  const [existingWorkOrders, setExistingWorkOrders] = useState<string[]>([]);
  const [salesOrders, setSalesOrders] = useState<any[]>([]);
  const [selectedSalesOrderId, setSelectedSalesOrderId] = useState<string>('');
  const [manifests, setManifests] = useState<ManifestEntry[]>([]);
  const [parsing, setParsing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadExistingWorkOrders();
    loadSalesOrders();
  }, []);

  const loadExistingWorkOrders = async () => {
    try {
      const { data, error } = await supabase
        .from('work_orders')
        .select('name')
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) {
        setExistingWorkOrders(data.map(wo => wo.name));
      }
    } catch (err) {
      console.error('Error loading work orders:', err);
    }
  };

  const loadSalesOrders = async () => {
    try {
      const { data, error } = await supabase
        .from('sales_orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) {
        setSalesOrders(data);
      }
    } catch (err) {
      console.error('Error loading sales orders:', err);
    }
  };

  const parsePDFText = (text: string): ParsedManifestData | null => {
    try {
      console.log('=== PDF TEXT START ===');
      console.log(text.substring(0, 500));
      console.log('=== PDF TEXT END ===');

      const manifestMatch = text.match(/Manifest No\.\s+(\d+)/);
      const dateMatch = text.match(/Date Created\s+(\d{1,2}\/\d{1,2}\/\d{4})/);
      const entityMatch = text.match(/Originating Entity\s+(.+?)(?=\s+For Agency Use Only|Originating License)/);
      const licenseMatch = text.match(/Originating License Number\s+([A-Z0-9-]+)/);

      console.log('Manifest:', manifestMatch?.[1]);
      console.log('Date:', dateMatch?.[1]);
      console.log('Entity:', entityMatch?.[1]);
      console.log('License:', licenseMatch?.[1]);

      const strains: StrainEntry[] = [];

      const packageSections = text.split(/(?=\d+\.\s+Package\s+\|)/);
      console.log('Package sections found:', packageSections.length);

      for (let idx = 0; idx < packageSections.length; idx++) {
        const section = packageSections[idx];
        console.log(`\n=== SECTION ${idx} START (first 500 chars) ===`);
        console.log(section.substring(0, 500));
        console.log('=== SECTION END ===');

        if (!section.match(/^\d+\.\s+Package\s+\|/)) {
          console.log('Skipping - not a package section');
          continue;
        }

        const packageNumMatch = section.match(/^(\d+)\.\s+Package/);
        const packageTagMatch = section.match(/Production Batch No\.[\s\S]*?(1A[A-Z0-9]+)/);
        const weightMatch = section.match(/Shp:\s*([\d.]+)\s*(lb|g|ea)/i);
        let strainMatch = section.match(/Strain:\s*([A-Za-z0-9][^\n\r]*?)(?:\s{2,}|$)/);

        if (!strainMatch) {
          const itemNameMatch = section.match(/Item Name[\s\S]*?Quantity[\s\S]*?([A-Z0-9][^\s\r\n]+)[\s\S]*?Shp:/i);
          if (itemNameMatch) {
            strainMatch = itemNameMatch;
          }
        }

        console.log('Package#:', packageNumMatch?.[1]);
        console.log('Tag:', packageTagMatch?.[1]);
        console.log('Weight:', weightMatch?.[1], weightMatch?.[2]);
        console.log('Strain:', strainMatch?.[1]);

        if (packageNumMatch && packageTagMatch && weightMatch && strainMatch) {
          const weightValue = parseFloat(weightMatch[1]);
          const rawUnit = weightMatch[2].toLowerCase();
          const weightUnit = (rawUnit === 'ea' ? 'lb' : rawUnit) as 'lb' | 'g';

          const strainName = strainMatch[1].trim().replace(/\s+/g, ' ');

          const defaultServices = facility === 'Lancaster'
            ? ['intake', 'bucking', 'hand_trim', 'bagging', 'final_audit']
            : ['intake', 'drying', 'drying_out', 'bucking', 'hand_trim', 'machine_trim', 'bagging', 'final_audit'];

          strains.push({
            name: strainName,
            weight: weightValue.toFixed(2),
            weightUnit: weightUnit,
            packageId: packageNumMatch[1],
            packageTag: packageTagMatch[1],
            services: defaultServices
          });
        }
      }

      console.log('Total strains found:', strains.length);

      if (!manifestMatch || strains.length === 0) {
        return null;
      }

      let parsedDate = new Date().toISOString().split('T')[0];
      if (dateMatch) {
        const [month, day, year] = dateMatch[1].split('/');
        parsedDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
      }

      return {
        manifestNumber: manifestMatch[1],
        receivedDate: parsedDate,
        originatingEntity: entityMatch?.[1]?.trim() || '',
        originatingLicense: licenseMatch?.[1] || '',
        strains
      };
    } catch (err) {
      console.error('Error parsing PDF:', err);
      return null;
    }
  };

  const extractTextFromPDF = async (file: File): Promise<string> => {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

    let fullText = '';

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item: any) => item.str)
        .join(' ');
      fullText += pageText + '\n';
    }

    return fullText;
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    console.log('=== FILE UPLOAD STARTED ===');
    console.log('Number of files:', files.length);

    setParsing(true);
    setError(null);

    const parsedManifests: ManifestEntry[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      console.log('Processing file:', file.name, 'Type:', file.type);

      if (file.type !== 'application/pdf') {
        console.log('Skipping non-PDF file');
        continue;
      }

      try {
        console.log('Extracting text from PDF...');
        const text = await extractTextFromPDF(file);
        console.log('Text extracted, length:', text.length);

        const parsedData = parsePDFText(text);
        console.log('Parse result:', parsedData);

        if (parsedData) {
          parsedManifests.push({
            ...parsedData,
            file: file,
            notes: ''
          });
        }
      } catch (err) {
        console.error(`Error parsing ${file.name}:`, err);
      }
    }

    if (parsedManifests.length === 0) {
      setError('Could not parse any manifests from the selected PDFs');
    } else {
      setManifests([...manifests, ...parsedManifests]);
    }

    setParsing(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const addManualManifest = () => {
    const defaultServices = facility === 'Lancaster'
      ? ['intake', 'bucking', 'hand_trim', 'bagging', 'final_audit']
      : ['intake', 'drying', 'drying_out', 'bucking', 'hand_trim', 'machine_trim', 'bagging', 'final_audit'];

    setManifests([...manifests, {
      manifestNumber: '',
      receivedDate: new Date().toISOString().split('T')[0],
      originatingEntity: '',
      originatingLicense: '',
      strains: [{ name: '', weight: '', weightUnit: 'g', packageTag: '', labelCode: '', services: defaultServices }],
      notes: ''
    }]);
  };

  const removeManifest = (index: number) => {
    setManifests(manifests.filter((_, i) => i !== index));
  };

  const updateManifest = (index: number, field: keyof ManifestEntry, value: any) => {
    const updated = [...manifests];
    updated[index] = { ...updated[index], [field]: value };
    setManifests(updated);
  };

  const updateStrain = (manifestIndex: number, strainIndex: number, field: keyof StrainEntry, value: string) => {
    const updated = [...manifests];
    updated[manifestIndex].strains[strainIndex] = {
      ...updated[manifestIndex].strains[strainIndex],
      [field]: value
    };
    setManifests(updated);
  };

  const addStrain = (manifestIndex: number) => {
    const defaultServices = facility === 'Lancaster'
      ? ['intake', 'bucking', 'hand_trim', 'bagging', 'final_audit']
      : ['intake', 'drying', 'drying_out', 'bucking', 'hand_trim', 'machine_trim', 'bagging', 'final_audit'];

    const updated = [...manifests];
    updated[manifestIndex].strains.push({ name: '', weight: '', weightUnit: 'g', packageTag: '', labelCode: '', services: defaultServices });
    setManifests(updated);
  };

  const removeStrain = (manifestIndex: number, strainIndex: number) => {
    const updated = [...manifests];
    if (updated[manifestIndex].strains.length > 1) {
      updated[manifestIndex].strains = updated[manifestIndex].strains.filter((_, i) => i !== strainIndex);
      setManifests(updated);
    }
  };

  const getDefaultServices = (workOrderName: string): Service[] => {
    if (workOrderName.trim().toUpperCase().startsWith('WO GF')) {
      return ['drying', 'bucking', 'hand_trim'];
    }
    return ['drying', 'bucking', 'hand_trim'];
  };

  const updateAllServicesInManifest = (manifestIndex: number, services: Service[]) => {
    const updated = [...manifests];
    updated[manifestIndex].strains = updated[manifestIndex].strains.map(strain => ({
      ...strain,
      services
    }));
    setManifests(updated);
  };

  const updateAllServicesInAllManifests = (services: Service[]) => {
    const updated = manifests.map(manifest => ({
      ...manifest,
      strains: manifest.strains.map(strain => ({
        ...strain,
        services
      }))
    }));
    setManifests(updated);
  };

  const calculateManifestWeight = (manifest: ManifestEntry) => {
    return manifest.strains.reduce((sum, strain) => {
      const weight = parseFloat(strain.weight) || 0;
      const weightInGrams = strain.weightUnit === 'lb' ? weight * 454 : weight;
      return sum + weightInGrams;
    }, 0);
  };

  const calculateTotalWeight = () => {
    return manifests.reduce((sum, manifest) => sum + calculateManifestWeight(manifest), 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (!workOrderName.trim()) {
        throw new Error('Please enter a work order name');
      }

      if (manifests.length === 0) {
        throw new Error('Please add at least one manifest');
      }

      let userId = null;
      if (environment !== 'sandbox') {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('User not authenticated');
        userId = user.id;
      }

      let workOrderId: string;

      const { data: existingWO } = await supabase
        .from('work_orders')
        .select('id')
        .eq('name', workOrderName.trim())
        .maybeSingle();

      if (existingWO) {
        workOrderId = existingWO.id;
      } else {
        const { data: newWO, error: woError } = await supabase
          .from('work_orders')
          .insert({
            name: workOrderName.trim(),
            facility,
            due_date: dueDate || null,
            created_by: userId
          })
          .select()
          .single();

        if (woError) throw woError;
        workOrderId = newWO.id;
      }

      for (const manifest of manifests) {
        const totalWeight = calculateManifestWeight(manifest);

        if (totalWeight === 0) {
          throw new Error(`Manifest ${manifest.manifestNumber} has zero weight`);
        }

        const validStrains = manifest.strains.filter(s => s.name.trim() && s.weight);
        if (validStrains.length === 0) {
          throw new Error(`Manifest ${manifest.manifestNumber} has no valid strains`);
        }

        let pdfPath = null;

        if (manifest.file && uploadMethod === 'pdf') {
          const fileExt = manifest.file.name.split('.').pop();
          const fileName = `${manifest.manifestNumber}-${Date.now()}.${fileExt}`;
          const { error: uploadError } = await supabase.storage
            .from('manifest-pdfs')
            .upload(fileName, manifest.file);

          if (uploadError) throw uploadError;
          pdfPath = fileName;
        }

        const { data: createdManifest, error: manifestError } = await supabase
          .from('manifests')
          .insert({
            work_order_id: workOrderId,
            sales_order_id: selectedSalesOrderId || null,
            manifest_number: manifest.manifestNumber,
            received_date: manifest.receivedDate,
            total_weight: totalWeight,
            notes: manifest.notes,
            pdf_file_path: pdfPath,
            pdf_uploaded_at: pdfPath ? new Date().toISOString() : null,
            originating_entity: manifest.originatingEntity || null,
            originating_license: manifest.originatingLicense || null,
            parsed_data: uploadMethod === 'pdf' ? { strains: validStrains } : null,
          })
          .select()
          .single();

        if (manifestError) throw manifestError;

        const cocInserts = validStrains.map(strain => ({
          manifest_id: createdManifest.id,
          strain_name: strain.name.trim(),
          manifest_weight: parseFloat(strain.weight),
          manifest_weight_unit: strain.weightUnit || 'g',
          package_tag: strain.packageTag || null,
          label_code: strain.labelCode || null,
          current_stage: 'intake',
          services: strain.services || ['drying', 'bucking', 'hand_trim'],
          completed: false,
        }));

        const { error: cocError } = await supabase.from('cocs').insert(cocInserts);

        if (cocError) throw cocError;
      }

      onComplete();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg p-8">
      <h2 className="text-3xl font-bold text-gray-900 mb-6">Create Work Order</h2>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Work Order Name *
          </label>
          <input
            type="text"
            value={workOrderName}
            onChange={(e) => setWorkOrderName(e.target.value)}
            required
            list="existing-work-orders"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
            placeholder="e.g., WO-2024-001 or Client Name"
          />
          {existingWorkOrders.length > 0 && (
            <datalist id="existing-work-orders">
              {existingWorkOrders.map(name => (
                <option key={name} value={name} />
              ))}
            </datalist>
          )}
          <p className="mt-1 text-xs text-gray-500">
            Enter a new work order name or select an existing one to add manifests to it
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Facility
          </label>
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => setFacility('Salinas')}
              className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-colors ${
                facility === 'Salinas'
                  ? 'bg-rose-800 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Salinas (Full Service)
            </button>
            <button
              type="button"
              onClick={() => setFacility('Lancaster')}
              className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-colors ${
                facility === 'Lancaster'
                  ? 'bg-rose-800 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Lancaster (Fixed Services)
            </button>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            {facility === 'Lancaster'
              ? 'Lancaster: Intake, Bucking, Hand Trim, Bagging, Final Audit (services are fixed)'
              : 'Salinas: All services available and editable'}
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Due Date (Optional)
          </label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
          />
          <p className="mt-1 text-xs text-gray-500">
            Target completion date for Final Audit (used for production queue scheduling)
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Sales Order (Optional)
          </label>
          <select
            value={selectedSalesOrderId}
            onChange={(e) => setSelectedSalesOrderId(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
          >
            <option value="">No Sales Order</option>
            {salesOrders.map((so) => (
              <option key={so.id} value={so.id}>
                {so.sales_order_number} - {so.client_name}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-gray-500">
            Link this manifest to an existing sales order to track pricing
          </p>
        </div>

        <div className="border-t pt-6">
          <div className="mb-4 flex gap-4">
            <button
              type="button"
              onClick={() => {
                setUploadMethod('pdf');
              }}
              className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-colors flex items-center justify-center ${
                uploadMethod === 'pdf'
                  ? 'bg-rose-800 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <Upload className="w-5 h-5 mr-2" />
              Upload PDF(s)
            </button>
            <button
              type="button"
              onClick={() => {
                setUploadMethod('manual');
              }}
              className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-colors flex items-center justify-center ${
                uploadMethod === 'manual'
                  ? 'bg-rose-800 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <Edit3 className="w-5 h-5 mr-2" />
              Manual Entry
            </button>
          </div>

          {uploadMethod === 'pdf' && (
            <div className="mb-6">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf"
                multiple
                onChange={handleFileSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={parsing}
                className="w-full py-8 border-2 border-dashed border-gray-300 rounded-lg hover:border-rose-500 transition-colors flex flex-col items-center justify-center gap-3 disabled:opacity-50"
              >
                <FileText className="w-12 h-12 text-gray-400" />
                <span className="text-lg font-medium text-gray-700">
                  {parsing ? 'Parsing PDFs...' : 'Click to upload METRC manifest PDF(s)'}
                </span>
                <span className="text-sm text-gray-500">Select one or multiple PDF files</span>
              </button>
            </div>
          )}

          {uploadMethod === 'manual' && manifests.length === 0 && (
            <button
              type="button"
              onClick={addManualManifest}
              className="w-full py-8 border-2 border-dashed border-gray-300 rounded-lg hover:border-rose-500 transition-colors flex flex-col items-center justify-center gap-3"
            >
              <Plus className="w-12 h-12 text-gray-400" />
              <span className="text-lg font-medium text-gray-700">Add Manifest</span>
            </button>
          )}
        </div>

        {manifests.length > 0 && (
          <>
            {manifests.length > 0 && facility === 'Salinas' && (
              <div className="border-t pt-6 mb-4">
                <div className="bg-rose-50 border border-orange-200 rounded-lg p-4">
                  <div className="text-sm font-medium text-gray-700 mb-2">Update All Services for All Manifests</div>
                  <ServiceSelector
                    selectedServices={manifests[0]?.strains[0]?.services || ['intake', 'drying', 'drying_out', 'bucking', 'hand_trim', 'machine_trim', 'bagging', 'final_audit']}
                    onChange={updateAllServicesInAllManifests}
                  />
                  <div className="text-xs text-gray-500 mt-2">
                    This will update services for every strain across all manifests
                  </div>
                </div>
              </div>
            )}
            {manifests.length > 0 && facility === 'Lancaster' && (
              <div className="border-t pt-6 mb-4">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                  <div className="text-sm font-medium text-gray-700 mb-2">Fixed Services (Lancaster)</div>
                  <div className="text-sm text-gray-600">
                    All strains will use: Intake → Bucking → Hand Trim → Bagging → Final Audit
                  </div>
                </div>
              </div>
            )}

            <div className="border-t pt-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-gray-900">
                  Manifests ({manifests.length})
                </h3>
                {uploadMethod === 'manual' && (
                  <button
                    type="button"
                    onClick={addManualManifest}
                    className="flex items-center px-3 py-1 bg-rose-800 text-white rounded-lg hover:bg-rose-900 transition-colors text-sm"
                  >
                    <Plus className="w-4 h-4 mr-1" />
                    Add Manifest
                  </button>
                )}
                {uploadMethod === 'pdf' && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={parsing}
                    className="flex items-center px-3 py-1 bg-rose-800 text-white rounded-lg hover:bg-rose-900 transition-colors text-sm disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4 mr-1" />
                    Add More PDFs
                  </button>
                )}
              </div>

              <div className="space-y-6 max-h-[600px] overflow-y-auto">
                {manifests.map((manifest, mIndex) => (
                  <div key={mIndex} className="bg-gray-50 border border-gray-300 rounded-lg p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center">
                        <FolderOpen className="w-5 h-5 text-rose-800 mr-2" />
                        <h4 className="text-lg font-semibold text-gray-900">
                          Manifest {mIndex + 1}
                          {manifest.file && (
                            <span className="ml-2 text-sm text-gray-600">({manifest.file.name})</span>
                          )}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeManifest(mIndex)}
                        className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          Manifest Number *
                        </label>
                        <input
                          type="text"
                          value={manifest.manifestNumber}
                          onChange={(e) => updateManifest(mIndex, 'manifestNumber', e.target.value)}
                          required
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                          placeholder="e.g., 0009614810"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          Received Date *
                        </label>
                        <input
                          type="date"
                          value={manifest.receivedDate}
                          onChange={(e) => updateManifest(mIndex, 'receivedDate', e.target.value)}
                          required
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                        />
                      </div>

                      {uploadMethod === 'pdf' && (
                        <>
                          <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">
                              Originating Entity
                            </label>
                            <input
                              type="text"
                              value={manifest.originatingEntity}
                              onChange={(e) => updateManifest(mIndex, 'originatingEntity', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">
                              Originating License
                            </label>
                            <input
                              type="text"
                              value={manifest.originatingLicense}
                              onChange={(e) => updateManifest(mIndex, 'originatingLicense', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                            />
                          </div>
                        </>
                      )}
                    </div>

                    <div className="mb-4">
                      <label className="block text-xs font-medium text-gray-600 mb-1">Notes</label>
                      <textarea
                        value={manifest.notes}
                        onChange={(e) => updateManifest(mIndex, 'notes', e.target.value)}
                        rows={2}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm"
                        placeholder="Additional notes..."
                      />
                    </div>

                    {facility === 'Salinas' && (
                      <div className="mb-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
                        <div className="text-xs font-medium text-gray-700 mb-2">Bulk Update Services for This Manifest</div>
                        <ServiceSelector
                          selectedServices={manifest.strains[0]?.services || ['intake', 'drying', 'drying_out', 'bucking', 'hand_trim', 'machine_trim', 'bagging', 'final_audit']}
                          onChange={(services) => updateAllServicesInManifest(mIndex, services)}
                        />
                        <div className="text-xs text-gray-500 mt-1">
                          This will update services for all strains in this manifest
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="block text-xs font-medium text-gray-600">
                          Strains ({manifest.strains.length})
                        </label>
                        <button
                          type="button"
                          onClick={() => addStrain(mIndex)}
                          className="text-xs text-rose-800 hover:text-rose-900"
                        >
                          + Add Strain
                        </button>
                      </div>

                      <div className="space-y-2">
                        {manifest.strains.map((strain, sIndex) => (
                          <div key={sIndex} className="bg-white border border-gray-200 rounded p-3">
                            <div className="grid grid-cols-1 gap-3">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={strain.name}
                                  onChange={(e) => updateStrain(mIndex, sIndex, 'name', e.target.value)}
                                  required
                                  className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                                  placeholder="Strain name"
                                />
                                <input
                                  type="text"
                                  value={strain.packageTag || ''}
                                  onChange={(e) => updateStrain(mIndex, sIndex, 'packageTag', e.target.value)}
                                  className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                                  placeholder="Package Tag (e.g., 1A4060300003AB7000002233)"
                                  readOnly={uploadMethod === 'pdf'}
                                />
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                <div className="flex gap-2">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={strain.weight}
                                    onChange={(e) => {
                                      const value = e.target.value;
                                      if (value === '' || /^\d*\.?\d*$/.test(value)) {
                                        updateStrain(mIndex, sIndex, 'weight', value);
                                      }
                                    }}
                                    onWheel={(e) => e.currentTarget.blur()}
                                    required
                                    className="flex-1 px-2 py-1 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                                    placeholder="Weight"
                                  />
                                  <select
                                    value={strain.weightUnit || 'g'}
                                    onChange={(e) => updateStrain(mIndex, sIndex, 'weightUnit', e.target.value)}
                                    className="px-2 py-1 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                                  >
                                    <option value="g">g</option>
                                    <option value="lb">lb</option>
                                  </select>
                                </div>
                                <input
                                  type="text"
                                  value={strain.labelCode || ''}
                                  onChange={(e) => updateStrain(mIndex, sIndex, 'labelCode', e.target.value)}
                                  className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                                  placeholder="Label Code"
                                />
                              </div>
                              {facility === 'Salinas' ? (
                                <div className="border-t pt-2">
                                  <ServiceSelector
                                    selectedServices={strain.services || ['intake', 'drying', 'drying_out', 'bucking', 'hand_trim', 'machine_trim', 'bagging', 'final_audit']}
                                    onChange={(services) => updateStrain(mIndex, sIndex, 'services', services)}
                                  />
                                </div>
                              ) : (
                                <div className="border-t pt-2">
                                  <div className="text-xs font-medium text-gray-600 mb-1">Services (Fixed)</div>
                                  <div className="text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded px-2 py-1">
                                    Intake → Bucking → Hand Trim → Bagging → Final Audit
                                  </div>
                                </div>
                              )}
                              {manifest.strains.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeStrain(mIndex, sIndex)}
                                  className="p-1 text-red-600 hover:bg-red-50 rounded self-start"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="mt-3 text-right">
                        <span className="text-sm font-semibold text-gray-700">
                          Manifest Weight: {calculateManifestWeight(manifest).toFixed(2)} g
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-rose-50 border border-orange-200 rounded-lg p-4">
              <div className="flex justify-between items-center">
                <span className="text-lg font-semibold text-gray-700">Total Weight (All Manifests):</span>
                <span className="text-2xl font-bold text-rose-800">
                  {calculateTotalWeight().toFixed(2)} g
                </span>
              </div>
            </div>

            <div className="flex gap-4">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 flex items-center justify-center px-6 py-3 bg-rose-800 text-white rounded-lg font-semibold hover:bg-rose-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Save className="w-5 h-5 mr-2" />
                {loading ? 'Creating...' : 'Create Work Order'}
              </button>
              <button
                type="button"
                onClick={onComplete}
                className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
