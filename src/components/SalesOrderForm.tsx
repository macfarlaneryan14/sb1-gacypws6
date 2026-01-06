import { useState, useEffect } from 'react';
import { useSupabase } from '../lib/supabase';
import { X, DollarSign, Save } from 'lucide-react';
import type { SalesOrder } from '../types';

interface ServiceRate {
  enabled: boolean;
  rate: string;
  rateType: 'per_finished_lb' | 'per_wet_lb';
}

interface SalesOrderFormProps {
  onClose: () => void;
  onSuccess: () => void;
  editingSalesOrder?: SalesOrder;
}

export default function SalesOrderForm({ onClose, onSuccess, editingSalesOrder }: SalesOrderFormProps) {
  const supabase = useSupabase();
  const [clientName, setClientName] = useState('');
  const [expectedStartDate, setExpectedStartDate] = useState('');
  const [services, setServices] = useState<Record<string, ServiceRate>>({
    transportation: { enabled: false, rate: '', rateType: 'per_wet_lb' },
    drying: { enabled: false, rate: '', rateType: 'per_wet_lb' },
    bucking: { enabled: false, rate: '', rateType: 'per_wet_lb' },
    machine_trim: { enabled: false, rate: '', rateType: 'per_finished_lb' },
    hand_trim: { enabled: false, rate: '', rateType: 'per_finished_lb' },
    bagging: { enabled: false, rate: '', rateType: 'per_finished_lb' },
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState('');

  useEffect(() => {
    const loadCurrentUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.email) {
        setCurrentUser(user.email.split('@')[0]);
      }
    };
    loadCurrentUser();

    if (editingSalesOrder) {
      setClientName(editingSalesOrder.client_name);
      setExpectedStartDate(editingSalesOrder.expected_start_date);

      const loadedServices: Record<string, ServiceRate> = {
        transportation: {
          enabled: !!editingSalesOrder.transportation_rate,
          rate: editingSalesOrder.transportation_rate?.toString() || '',
          rateType: editingSalesOrder.transportation_rate_type || 'per_wet_lb'
        },
        drying: {
          enabled: !!editingSalesOrder.drying_rate,
          rate: editingSalesOrder.drying_rate?.toString() || '',
          rateType: editingSalesOrder.drying_rate_type || 'per_wet_lb'
        },
        bucking: {
          enabled: !!editingSalesOrder.bucking_rate,
          rate: editingSalesOrder.bucking_rate?.toString() || '',
          rateType: editingSalesOrder.bucking_rate_type || 'per_wet_lb'
        },
        machine_trim: {
          enabled: !!editingSalesOrder.machine_trim_rate,
          rate: editingSalesOrder.machine_trim_rate?.toString() || '',
          rateType: editingSalesOrder.machine_trim_rate_type || 'per_finished_lb'
        },
        hand_trim: {
          enabled: !!editingSalesOrder.hand_trim_rate,
          rate: editingSalesOrder.hand_trim_rate?.toString() || '',
          rateType: editingSalesOrder.hand_trim_rate_type || 'per_finished_lb'
        },
        bagging: {
          enabled: !!editingSalesOrder.bagging_rate,
          rate: editingSalesOrder.bagging_rate?.toString() || '',
          rateType: editingSalesOrder.bagging_rate_type || 'per_finished_lb'
        },
      };
      setServices(loadedServices);
    }
  }, [editingSalesOrder]);

  const serviceLabels: Record<string, string> = {
    transportation: 'Transportation',
    drying: 'Drying/Curing',
    bucking: 'Bucking',
    machine_trim: 'Machine Trim',
    hand_trim: 'Hand Trim',
    bagging: 'Bagging',
  };

  const toggleService = (serviceName: string) => {
    setServices({
      ...services,
      [serviceName]: {
        ...services[serviceName],
        enabled: !services[serviceName].enabled,
      },
    });
  };

  const updateServiceRate = (serviceName: string, rate: string) => {
    setServices({
      ...services,
      [serviceName]: {
        ...services[serviceName],
        rate,
      },
    });
  };

  const updateServiceRateType = (serviceName: string, rateType: 'per_finished_lb' | 'per_wet_lb') => {
    setServices({
      ...services,
      [serviceName]: {
        ...services[serviceName],
        rateType,
      },
    });
  };

  const getNextSalesOrderNumber = async (): Promise<string> => {
    const { data, error } = await supabase
      .from('sales_orders')
      .select('sales_order_number')
      .order('created_at', { ascending: false })
      .limit(1);

    if (error) throw error;

    if (!data || data.length === 0) {
      return 'SO1';
    }

    const lastNumber = data[0].sales_order_number;
    const numberPart = parseInt(lastNumber.replace(/SA|SO/, ''));
    return `SO${numberPart + 1}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const enabledServices = Object.entries(services).filter(([_, service]) => service.enabled);

      if (enabledServices.length === 0) {
        setError('Please select at least one service');
        setLoading(false);
        return;
      }

      for (const [serviceName, service] of enabledServices) {
        if (service.rate && parseFloat(service.rate) < 0) {
          setError(`Rate for ${serviceLabels[serviceName]} cannot be negative`);
          setLoading(false);
          return;
        }
      }

      const salesOrderData: any = {
        client_name: clientName,
        expected_start_date: expectedStartDate,
      };

      if (!editingSalesOrder) {
        const salesOrderNumber = await getNextSalesOrderNumber();
        salesOrderData.sales_order_number = salesOrderNumber;
        salesOrderData.created_by = currentUser;
      }

      Object.keys(serviceLabels).forEach((serviceName) => {
        const service = services[serviceName];
        if (service.enabled) {
          salesOrderData[`${serviceName}_rate`] = service.rate ? parseFloat(service.rate) : 0;
          salesOrderData[`${serviceName}_rate_type`] = service.rateType;
        } else {
          salesOrderData[`${serviceName}_rate`] = null;
          salesOrderData[`${serviceName}_rate_type`] = null;
        }
      });

      if (editingSalesOrder) {
        const { error: updateError } = await supabase
          .from('sales_orders')
          .update(salesOrderData)
          .eq('id', editingSalesOrder.id);

        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from('sales_orders')
          .insert(salesOrderData);

        if (insertError) throw insertError;
      }

      onSuccess();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-2xl font-bold text-gray-900">{editingSalesOrder ? 'Edit Sales Order' : 'Create Sales Order'}</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Client Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-transparent"
                placeholder="Enter client name"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Expected Start Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={expectedStartDate}
                onChange={(e) => setExpectedStartDate(e.target.value)}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-transparent"
              />
            </div>

            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Services & Rates</h3>
              <p className="text-sm text-gray-600 mb-4">
                Select services and enter rates for this order
              </p>

              <div className="space-y-4">
                {Object.entries(services).map(([serviceName, service]) => (
                  <div
                    key={serviceName}
                    className={`border rounded-lg p-4 transition-colors ${
                      service.enabled ? 'border-slate-500 bg-slate-50' : 'border-gray-200'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <input
                        type="checkbox"
                        checked={service.enabled}
                        onChange={() => toggleService(serviceName)}
                        className="mt-1 w-5 h-5 text-slate-700 rounded focus:ring-2 focus:ring-slate-500"
                      />
                      <div className="flex-1">
                        <label className="text-sm font-semibold text-gray-900 cursor-pointer" onClick={() => toggleService(serviceName)}>
                          {serviceLabels[serviceName]}
                        </label>

                        {service.enabled && (
                          <div className="mt-3 grid grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-medium text-gray-600 mb-1">
                                Rate ($)
                              </label>
                              <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                  <DollarSign className="w-4 h-4 text-gray-400" />
                                </div>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={service.rate}
                                  onChange={(e) => updateServiceRate(serviceName, e.target.value)}
                                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-transparent"
                                  placeholder="0.00"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-xs font-medium text-gray-600 mb-1">
                                Rate Type
                              </label>
                              <select
                                value={service.rateType}
                                onChange={(e) =>
                                  updateServiceRateType(serviceName, e.target.value as 'per_finished_lb' | 'per_wet_lb')
                                }
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-slate-500 focus:border-transparent"
                              >
                                <option value="per_wet_lb">Per Wet Lb</option>
                                <option value="per_finished_lb">Per Finished Lb</option>
                              </select>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </form>

        <div className="p-6 border-t border-gray-200">
          <div className="flex gap-4">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 px-6 py-3 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="submit"
              onClick={handleSubmit}
              disabled={loading}
              className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-slate-700 text-white rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-5 h-5" />
              {loading ? (editingSalesOrder ? 'Updating...' : 'Creating...') : (editingSalesOrder ? 'Update Sales Order' : 'Create Sales Order')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
