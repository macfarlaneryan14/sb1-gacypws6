import { useState, useEffect } from 'react';
import { useSupabase } from '../lib/supabase';
import { X, Plus, DollarSign, Calendar, Eye, Edit } from 'lucide-react';
import SalesOrderForm from './SalesOrderForm';
import SalesOrderDetails from './SalesOrderDetails';
import type { SalesOrder } from '../types';

interface SalesOrdersListProps {
  onClose: () => void;
}

export default function SalesOrdersList({ onClose }: SalesOrdersListProps) {
  const supabase = useSupabase();
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>([]);
  const [workOrders, setWorkOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingOrder, setEditingOrder] = useState<SalesOrder | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<SalesOrder | null>(null);
  const [filter, setFilter] = useState<'all' | 'open' | 'assigned'>('all');

  useEffect(() => {
    fetchSalesOrders();
    fetchWorkOrders();
  }, []);

  const fetchSalesOrders = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('sales_orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSalesOrders(data || []);
    } catch (error) {
      console.error('Error fetching sales orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchWorkOrders = async () => {
    try {
      const { data, error } = await supabase
        .from('work_orders')
        .select('id, sales_order_id')
        .not('sales_order_id', 'is', null);

      if (error) throw error;
      setWorkOrders(data || []);
    } catch (error) {
      console.error('Error fetching work orders:', error);
    }
  };

  const handleSuccess = () => {
    setShowForm(false);
    setEditingOrder(null);
    fetchSalesOrders();
  };

  const isAssigned = (salesOrderId: string) => {
    return workOrders.some(wo => wo.sales_order_id === salesOrderId);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getEnabledServices = (order: SalesOrder) => {
    const services = [];
    if (order.transportation_rate) services.push('Transportation');
    if (order.drying_rate) services.push('Drying');
    if (order.bucking_rate) services.push('Bucking');
    if (order.machine_trim_rate) services.push('Machine Trim');
    if (order.hand_trim_rate) services.push('Hand Trim');
    if (order.bagging_rate) services.push('Bagging');
    return services;
  };

  return (
    <>
      {(showForm || editingOrder) && (
        <SalesOrderForm
          onClose={() => {
            setShowForm(false);
            setEditingOrder(null);
          }}
          onSuccess={handleSuccess}
          editingSalesOrder={editingOrder || undefined}
        />
      )}

      {selectedOrder && (
        <SalesOrderDetails
          salesOrder={selectedOrder}
          onClose={() => setSelectedOrder(null)}
        />
      )}

      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-40 p-4">
        <div className="bg-white rounded-xl shadow-2xl max-w-6xl w-full max-h-[90vh] flex flex-col">
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Sales Orders</h2>
              <p className="text-sm text-gray-600 mt-1">Manage anticipated orders and pricing</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowForm(true)}
                className="flex items-center gap-2 px-4 py-2 bg-slate-700 text-white rounded-lg font-semibold hover:bg-slate-800 transition-colors"
              >
                <Plus className="w-5 h-5" />
                New Sales Order
              </button>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          <div className="border-b border-gray-200 px-6 py-3">
            <div className="flex gap-2">
              <button
                onClick={() => setFilter('all')}
                className={`px-4 py-2 rounded-lg transition-colors ${
                  filter === 'all'
                    ? 'bg-slate-700 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setFilter('open')}
                className={`px-4 py-2 rounded-lg transition-colors ${
                  filter === 'open'
                    ? 'bg-slate-700 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Open
              </button>
              <button
                onClick={() => setFilter('assigned')}
                className={`px-4 py-2 rounded-lg transition-colors ${
                  filter === 'assigned'
                    ? 'bg-slate-700 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Assigned
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {loading ? (
              <div className="text-center py-12">
                <p className="text-gray-600 text-lg">Loading...</p>
              </div>
            ) : salesOrders.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-600 text-lg mb-4">No sales orders yet</p>
                <button
                  onClick={() => setShowForm(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-slate-700 text-white rounded-lg font-semibold hover:bg-slate-800 transition-colors"
                >
                  <Plus className="w-5 h-5" />
                  Create Your First Sales Order
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {salesOrders
                  .filter((order) => {
                    if (filter === 'open') return !isAssigned(order.id);
                    if (filter === 'assigned') return isAssigned(order.id);
                    return true;
                  })
                  .map((order) => {
                  const services = getEnabledServices(order);
                  return (
                    <div
                      key={order.id}
                      className="border border-gray-200 rounded-lg p-5 hover:border-slate-300 hover:shadow-md transition-all cursor-pointer"
                      onClick={() => setSelectedOrder(order)}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <h3 className="text-lg font-bold text-gray-900">{order.sales_order_number}</h3>
                            {isAssigned(order.id) ? (
                              <span className="px-2 py-0.5 text-xs font-semibold rounded bg-rose-100 text-rose-900">
                                Assigned
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 text-xs font-semibold rounded bg-gray-100 text-gray-800">
                                Open
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-600">{order.client_name}</p>
                        </div>
                        <div className="flex gap-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingOrder(order);
                            }}
                            className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                            title="Edit sales order"
                          >
                            <Edit className="w-5 h-5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedOrder(order);
                            }}
                            className="p-2 text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
                            title="View details"
                          >
                            <Eye className="w-5 h-5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-sm text-gray-600 mb-3">
                        <Calendar className="w-4 h-4" />
                        <span>{formatDate(order.expected_start_date)}</span>
                      </div>

                      <div className="flex items-center gap-2 text-sm text-slate-700 mb-3">
                        <DollarSign className="w-4 h-4" />
                        <span className="font-semibold">{services.length} {services.length === 1 ? 'Service' : 'Services'}</span>
                      </div>

                      <div className="text-xs text-gray-500">
                        Created by {order.created_by} on {formatDate(order.created_at)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
