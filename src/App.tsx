import { useState, useEffect } from 'react';
import { useAuth } from './lib/AuthContext';
import { useSupabase } from './lib/supabase';
import { useEnvironment } from './lib/EnvironmentContext';
import Dashboard from './components/Dashboard';
import ManifestForm from './components/ManifestForm';
import COCWorkflow from './components/COCWorkflow';
import PrintLabels from './components/PrintLabels';
import WorkOrderReport from './components/WorkOrderReport';
import ProductionQueue from './components/ProductionQueue';
import AuthForm from './components/AuthForm';
import ResetPassword from './components/ResetPassword';
import ChangePassword from './components/ChangePassword';
import ManageSecurityQuestion from './components/ManageSecurityQuestion';
import { Leaf } from 'lucide-react';
import type { COC, WorkOrder } from './types';

function App() {
  const { user, loading, signOut } = useAuth();
  const { environment } = useEnvironment();
  const supabase = useSupabase();
  const [view, setView] = useState<'dashboard' | 'create-manifest' | 'coc-workflow' | 'print-labels' | 'work-order-report' | 'change-password' | 'settings'>('dashboard');
  const [selectedCOC, setSelectedCOC] = useState<COC | null>(null);
  const [selectedCOCContext, setSelectedCOCContext] = useState<{ workOrderName: string; workOrderId: string } | null>(null);
  const [printData, setPrintData] = useState<{ cocs: COC[]; workOrderName: string } | null>(null);
  const [selectedWorkOrder, setSelectedWorkOrder] = useState<WorkOrder | null>(null);
  const [isResetPassword, setIsResetPassword] = useState(false);
  const [isPopupMode, setIsPopupMode] = useState(false);
  const [openProcessWorkOrderId, setOpenProcessWorkOrderId] = useState<string | null>(null);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const popup = urlParams.get('popup');

    if (popup === 'queue') {
      setIsPopupMode(true);
    }

    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const type = hashParams.get('type');

    if (type === 'recovery') {
      setIsResetPassword(true);
    }
  }, []);

  const handleSignOut = async () => {
    await signOut();
    setView('dashboard');
  };

  const handleCOCSelect = (coc: COC, workOrderName: string, workOrderId: string) => {
    if (!coc || !coc.id) {
      return;
    }
    setSelectedCOC(coc);
    setSelectedCOCContext({ workOrderName, workOrderId });
    setView('coc-workflow');
  };

  const handleBackToDashboard = () => {
    setView('dashboard');
    setSelectedCOC(null);
    setSelectedCOCContext(null);
    setPrintData(null);
    setSelectedWorkOrder(null);
    setOpenProcessWorkOrderId(null);
  };

  const handleBackToWorkOrder = () => {
    if (selectedCOCContext) {
      setOpenProcessWorkOrderId(selectedCOCContext.workOrderId);
    }
    setView('dashboard');
    setSelectedCOC(null);
    setSelectedCOCContext(null);
  };

  const handlePrintLabels = (cocs: COC[], workOrderName: string) => {
    setPrintData({ cocs, workOrderName });
    setView('print-labels');
  };

  const handleViewReport = (workOrder: WorkOrder) => {
    setSelectedWorkOrder(workOrder);
    setView('work-order-report');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-brand-600 text-xl">Loading...</div>
      </div>
    );
  }

  if (isResetPassword) {
    return <ResetPassword />;
  }

  // Sandbox mode bypasses authentication
  if (!user && environment !== 'sandbox') {
    return <AuthForm />;
  }

  if (isPopupMode) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <ProductionQueue />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <nav className="bg-white shadow-md">
        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <img src="/Trimco Logo .jpg" alt="Trimco" className="h-12 w-auto" />
              <h1 className="text-2xl font-bold text-gray-900">COC Processor</h1>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => handleBackToDashboard()}
                className={`px-3 py-2 rounded-lg transition-colors whitespace-nowrap ${
                  view === 'dashboard'
                    ? 'bg-brand-600 text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                Dashboard
              </button>
              <button
                onClick={() => setView('create-manifest')}
                className={`px-3 py-2 rounded-lg transition-colors whitespace-nowrap ${
                  view === 'create-manifest'
                    ? 'bg-brand-600 text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                New Manifest
              </button>
              <button
                onClick={() => setView('settings')}
                className={`px-3 py-2 rounded-lg transition-colors whitespace-nowrap ${
                  view === 'settings'
                    ? 'bg-brand-600 text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                Settings
              </button>
              <div className="h-6 w-px bg-gray-300 mx-2"></div>
              <span className="text-sm text-gray-600 whitespace-nowrap">
                {environment === 'sandbox' ? 'Sandbox Mode' : user?.email}
              </span>
              <button
                onClick={handleSignOut}
                className="px-4 py-2 bg-rose-800 text-white rounded-lg hover:bg-rose-900 transition-colors whitespace-nowrap font-semibold"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {view === 'dashboard' && <Dashboard onCOCSelect={handleCOCSelect} onPrintLabels={handlePrintLabels} onViewReport={handleViewReport} onSettingsClick={() => setView('settings')} openProcessWorkOrderId={openProcessWorkOrderId} onProcessWorkOrderClose={() => setOpenProcessWorkOrderId(null)} />}
        {view === 'create-manifest' && (
          <ManifestForm onComplete={() => setView('dashboard')} />
        )}
        {view === 'coc-workflow' && (
          selectedCOC && selectedCOCContext ? (
            <COCWorkflow
              coc={selectedCOC}
              workOrderName={selectedCOCContext.workOrderName}
              workOrderId={selectedCOCContext.workOrderId}
              onBack={handleBackToDashboard}
              onBackToWorkOrder={handleBackToWorkOrder}
            />
          ) : (
            <div className="bg-red-50 border border-red-200 rounded-xl p-8 text-center">
              <h3 className="text-xl font-bold text-red-900 mb-4">Unable to Load COC</h3>
              <p className="text-red-700 mb-6">The selected Chain of Custody data could not be loaded.</p>
              <button
                onClick={handleBackToDashboard}
                className="px-6 py-3 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 transition-colors"
              >
                Back to Dashboard
              </button>
            </div>
          )
        )}
        {view === 'print-labels' && printData && (
          <PrintLabels
            cocs={printData.cocs}
            workOrderName={printData.workOrderName}
            onBack={handleBackToDashboard}
          />
        )}
        {view === 'work-order-report' && selectedWorkOrder && (
          <WorkOrderReport
            workOrder={selectedWorkOrder}
            onBack={handleBackToDashboard}
          />
        )}
        {view === 'settings' && (
          <div className="space-y-6">
            <ChangePassword onBack={handleBackToDashboard} />
            <ManageSecurityQuestion />
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
