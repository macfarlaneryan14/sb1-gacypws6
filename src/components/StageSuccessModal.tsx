import { CheckCircle, ArrowRight, Home } from 'lucide-react';

interface StageSuccessModalProps {
  stageName: string;
  onContinue: () => void;
  onBackToDashboard: () => void;
}

export default function StageSuccessModal({ stageName, onContinue, onBackToDashboard }: StageSuccessModalProps) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
        <div className="flex items-center justify-center mb-4">
          <div className="w-16 h-16 bg-rose-100 rounded-full flex items-center justify-center">
            <CheckCircle className="w-10 h-10 text-rose-800" />
          </div>
        </div>
        <h3 className="text-2xl font-bold text-center text-gray-900 mb-2">
          Stage Completed!
        </h3>
        <p className="text-center text-gray-600 mb-6">
          The {stageName} stage has been completed successfully.
        </p>
        <div className="space-y-3">
          <button
            onClick={onContinue}
            className="w-full flex items-center justify-center px-6 py-3 bg-rose-800 text-white rounded-lg font-semibold hover:bg-rose-900 transition-colors"
          >
            <ArrowRight className="w-5 h-5 mr-2" />
            Continue to Next Step
          </button>
          <button
            onClick={onBackToDashboard}
            className="w-full flex items-center justify-center px-6 py-3 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition-colors"
          >
            <Home className="w-5 h-5 mr-2" />
            Back to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
