import { Check } from 'lucide-react';
import type { Service } from '../types';

interface ServiceSelectorProps {
  selectedServices: Service[];
  onChange: (services: Service[]) => void;
  disabled?: boolean;
}

const SERVICE_OPTIONS: { id: Service; label: string; description: string }[] = [
  { id: 'intake', label: 'Intake', description: 'Initial weight recording' },
  { id: 'drying', label: 'Drying', description: 'Dry the material' },
  { id: 'drying_out', label: 'Drying Out', description: 'Post-drying processing' },
  { id: 'bucking', label: 'Bucking', description: 'Remove stems from buds' },
  { id: 'machine_trim', label: 'Machine Trim', description: 'Machine trimming' },
  { id: 'hand_trim', label: 'Hand Trim', description: 'Manual hand trimming' },
  { id: 'bagging', label: 'Bagging', description: 'Bag finished product' },
  { id: 'final_audit', label: 'Final Audit', description: 'Final quality check' },
];

const COMMON_WORKFLOWS = [
  { label: 'Full Service (Salinas)', services: ['intake', 'drying', 'drying_out', 'bucking', 'hand_trim', 'machine_trim', 'bagging', 'final_audit'] as Service[] },
  { label: 'Lancaster Fixed', services: ['intake', 'bucking', 'hand_trim', 'bagging', 'final_audit'] as Service[] },
  { label: 'Drying, Bucking, Machine Trim, Hand Trim', services: ['intake', 'drying', 'drying_out', 'bucking', 'machine_trim', 'hand_trim', 'bagging', 'final_audit'] as Service[] },
  { label: 'Drying, Bucking, Hand Trim', services: ['intake', 'drying', 'drying_out', 'bucking', 'hand_trim', 'bagging', 'final_audit'] as Service[] },
  { label: 'Bucking, Machine Trim, Hand Trim', services: ['intake', 'bucking', 'machine_trim', 'hand_trim', 'bagging', 'final_audit'] as Service[] },
  { label: 'Bucking, Hand Trim', services: ['intake', 'bucking', 'hand_trim', 'bagging', 'final_audit'] as Service[] },
];

export default function ServiceSelector({ selectedServices, onChange, disabled }: ServiceSelectorProps) {
  const toggleService = (service: Service) => {
    if (disabled) return;

    if (selectedServices.includes(service)) {
      onChange(selectedServices.filter(s => s !== service));
    } else {
      onChange([...selectedServices, service]);
    }
  };

  const selectWorkflow = (services: Service[]) => {
    if (disabled) return;
    onChange(services);
  };

  const currentWorkflow = COMMON_WORKFLOWS.find(w =>
    w.services.length === selectedServices.length &&
    w.services.every(s => selectedServices.includes(s))
  );

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs font-medium text-gray-700 mb-2">
          Quick Select Common Workflows
        </label>
        <div className="flex flex-wrap gap-2">
          {COMMON_WORKFLOWS.map((workflow) => (
            <button
              key={workflow.label}
              type="button"
              onClick={() => selectWorkflow(workflow.services)}
              disabled={disabled}
              className={`px-3 py-1 text-xs rounded-full transition-colors ${
                currentWorkflow?.label === workflow.label
                  ? 'bg-rose-800 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {workflow.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700 mb-2">
          Or Select Individual Services
        </label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {SERVICE_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => toggleService(option.id)}
              disabled={disabled}
              className={`flex items-center gap-2 px-3 py-2 text-sm rounded-lg border-2 transition-all ${
                selectedServices.includes(option.id)
                  ? 'border-rose-800 bg-rose-50 text-orange-900'
                  : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              <div
                className={`w-5 h-5 rounded flex items-center justify-center border-2 transition-colors ${
                  selectedServices.includes(option.id)
                    ? 'border-rose-800 bg-rose-800'
                    : 'border-gray-300 bg-white'
                }`}
              >
                {selectedServices.includes(option.id) && (
                  <Check className="w-3 h-3 text-white" />
                )}
              </div>
              <div className="flex-1 text-left">
                <div className="font-medium">{option.label}</div>
                <div className="text-xs text-gray-500">{option.description}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {selectedServices.length === 0 && (
        <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-2 py-1">
          Please select at least one service
        </p>
      )}

      {selectedServices.length > 0 && (
        <div className="text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded px-3 py-2">
          <span className="font-medium">Selected services:</span>{' '}
          {selectedServices.map(s => SERVICE_OPTIONS.find(o => o.id === s)?.label).join(', ')}
        </div>
      )}
    </div>
  );
}
