import { X, DollarSign, Calendar, User } from 'lucide-react';

interface SalesOrder {
  id: string;
  sales_order_number: string;
  client_name: string;
  expected_start_date: string;
  transportation_rate?: number;
  transportation_rate_type?: string;
  drying_rate?: number;
  drying_rate_type?: string;
  bucking_rate?: number;
  bucking_rate_type?: string;
  machine_trim_rate?: number;
  machine_trim_rate_type?: string;
  hand_trim_rate?: number;
  hand_trim_rate_type?: string;
  bagging_rate?: number;
  bagging_rate_type?: string;
  created_by: string;
  created_at: string;
}

interface SalesOrderDetailsProps {
  salesOrder: SalesOrder;
  onClose: () => void;
}

export default function SalesOrderDetails({ salesOrder, onClose }: SalesOrderDetailsProps) {
  const serviceLabels: Record<string, string> = {
    transportation: 'Transportation',
    drying: 'Drying/Curing',
    bucking: 'Bucking',
    machine_trim: 'Machine Trim',
    hand_trim: 'Hand Trim',
    bagging: 'Bagging',
  };

  const formatRateType = (rateType: string) => {
    if (rateType === 'per_finished_lb') return 'Per Finished Lb';
    if (rateType === 'per_wet_lb') return 'Per Wet Lb';
    return rateType;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const enabledServices = Object.keys(serviceLabels).filter((serviceName) => {
    const rateKey = `${serviceName}_rate` as keyof SalesOrder;
    return salesOrder[rateKey] != null;
  });

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">{salesOrder.sales_order_number}</h2>
            <p className="text-sm text-gray-600 mt-1">{salesOrder.client_name}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-lg">
                <Calendar className="w-5 h-5 text-slate-700" />
                <div>
                  <p className="text-xs text-gray-600">Expected Start Date</p>
                  <p className="text-sm font-semibold text-gray-900">
                    {formatDate(salesOrder.expected_start_date)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg">
                <User className="w-5 h-5 text-gray-600" />
                <div>
                  <p className="text-xs text-gray-600">Created By</p>
                  <p className="text-sm font-semibold text-gray-900">{salesOrder.created_by}</p>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Selected Services & Rates</h3>

              {enabledServices.length === 0 ? (
                <p className="text-sm text-gray-600">No services selected</p>
              ) : (
                <div className="space-y-3">
                  {enabledServices.map((serviceName) => {
                    const rateKey = `${serviceName}_rate` as keyof SalesOrder;
                    const rateTypeKey = `${serviceName}_rate_type` as keyof SalesOrder;
                    const rate = salesOrder[rateKey] as number;
                    const rateType = salesOrder[rateTypeKey] as string;

                    return (
                      <div
                        key={serviceName}
                        className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:border-slate-300 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center">
                            <DollarSign className="w-5 h-5 text-slate-700" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-gray-900">
                              {serviceLabels[serviceName]}
                            </p>
                            <p className="text-xs text-gray-600">{formatRateType(rateType)}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold text-gray-900">${rate.toFixed(2)}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="p-6 border-t border-gray-200">
          <button
            onClick={onClose}
            className="w-full px-6 py-3 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
