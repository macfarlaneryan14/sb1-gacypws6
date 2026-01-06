import { useState, useEffect } from 'react';
import { useSupabase } from '../lib/supabase';
import { AlertCircle, CheckCircle, Shield } from 'lucide-react';

const SECURITY_QUESTIONS = [
  'What was the name of your first pet?',
  'What city were you born in?',
  'What is your mother\'s maiden name?',
  'What was the name of your first school?',
  'What is your favorite book?',
];

export default function ManageSecurityQuestion() {
  const supabase = useSupabase();
  const [hasQuestion, setHasQuestion] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState('');
  const [selectedQuestion, setSelectedQuestion] = useState(SECURITY_QUESTIONS[0]);
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    loadSecurityQuestion();
  }, []);

  const loadSecurityQuestion = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('security_questions')
        .select('question')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setHasQuestion(true);
        setCurrentQuestion(data.question);
        setSelectedQuestion(data.question);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      if (!answer.trim()) {
        throw new Error('Please provide an answer to the security question');
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const answerHash = btoa(answer.toLowerCase().trim());

      if (hasQuestion) {
        const { error: updateError } = await supabase
          .from('security_questions')
          .update({
            question: selectedQuestion,
            answer_hash: answerHash,
          })
          .eq('user_id', user.id);

        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from('security_questions')
          .insert({
            user_id: user.id,
            question: selectedQuestion,
            answer_hash: answerHash,
          });

        if (insertError) throw insertError;
      }

      setSuccess(true);
      setHasQuestion(true);
      setCurrentQuestion(selectedQuestion);
      setAnswer('');

      setTimeout(() => {
        setSuccess(false);
      }, 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-center">
          <Shield className="w-5 h-5 text-rose-800 mr-2" />
          <h2 className="text-xl font-semibold">Security Question</h2>
        </div>
        <p className="text-gray-500 mt-4">Loading...</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex items-center mb-4">
        <Shield className="w-5 h-5 text-rose-800 mr-2" />
        <h2 className="text-xl font-semibold">
          {hasQuestion ? 'Update Security Question' : 'Set Up Security Question'}
        </h2>
      </div>

      {!hasQuestion && (
        <div className="mb-4 p-3 bg-slate-50 border border-slate-200 rounded-lg">
          <p className="text-sm text-slate-900">
            Set up a security question to enable password recovery if you forget your password.
          </p>
        </div>
      )}

      {hasQuestion && (
        <div className="mb-4">
          <p className="text-sm text-gray-600">
            Current question: <span className="font-medium text-gray-900">{currentQuestion}</span>
          </p>
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start">
          <AlertCircle className="w-5 h-5 text-red-600 mr-2 flex-shrink-0 mt-0.5" />
          <span className="text-sm text-red-800">{error}</span>
        </div>
      )}

      {success && (
        <div className="mb-4 p-3 bg-rose-50 border border-orange-200 rounded-lg flex items-start">
          <CheckCircle className="w-5 h-5 text-rose-800 mr-2 flex-shrink-0 mt-0.5" />
          <span className="text-sm text-rose-900">
            Security question {hasQuestion ? 'updated' : 'saved'} successfully!
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="securityQuestion" className="block text-sm font-medium text-gray-700 mb-1">
            Security Question
          </label>
          <select
            id="securityQuestion"
            value={selectedQuestion}
            onChange={(e) => setSelectedQuestion(e.target.value)}
            required
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
          >
            {SECURITY_QUESTIONS.map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="answer" className="block text-sm font-medium text-gray-700 mb-1">
            Answer
          </label>
          <input
            id="answer"
            type="text"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            required
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
            placeholder="Your answer (case-insensitive)"
          />
          <p className="mt-1 text-xs text-gray-500">
            Remember your answer - you'll need it to reset your password if you forget it.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-2 bg-rose-800 text-white rounded-lg font-semibold hover:bg-rose-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? 'Saving...' : hasQuestion ? 'Update Security Question' : 'Save Security Question'}
        </button>
      </form>
    </div>
  );
}
