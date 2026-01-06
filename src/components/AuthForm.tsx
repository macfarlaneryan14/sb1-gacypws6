import { useState, useEffect } from 'react';
import { useSupabase } from '../lib/supabase';
import { useEnvironment } from '../lib/EnvironmentContext';
import { Leaf, AlertCircle, Database } from 'lucide-react';
import ForgotPasswordFlow from './ForgotPasswordFlow';

const SECURITY_QUESTIONS = [
  'What was the name of your first pet?',
  'What city were you born in?',
  'What is your mother\'s maiden name?',
  'What was the name of your first school?',
  'What is your favorite book?',
];

export default function AuthForm() {
  const supabase = useSupabase();
  const { environment, setEnvironment, isSandboxConfigured } = useEnvironment();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [securityQuestion, setSecurityQuestion] = useState(SECURITY_QUESTIONS[0]);
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sandbox mode bypasses login entirely
  if (environment === 'sandbox') {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isSignUp) {
        if (!securityAnswer.trim()) {
          throw new Error('Please provide an answer to the security question');
        }

        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;

        if (data.user && data.session) {
          await supabase.auth.setSession({
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
          });

          const answerHash = btoa(securityAnswer.toLowerCase().trim());
          const { error: sqError } = await supabase
            .from('security_questions')
            .insert({
              user_id: data.user.id,
              question: securityQuestion,
              answer_hash: answerHash,
            });

          if (sqError) throw sqError;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 to-rose-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-md">
        <div className="flex flex-col items-center justify-center mb-8">
          <img src="/Trimco Logo .jpg" alt="Trimco" className="h-24 w-auto mb-4" />
          <h1 className="text-3xl font-bold text-gray-900">COC Tracker</h1>

          {isSandboxConfigured && (
            <div className="flex gap-2 mt-4">
              <button
                type="button"
                onClick={() => setEnvironment('production')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  environment === 'production'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                <Database className="w-4 h-4 inline mr-1" />
                Production
              </button>
              <button
                type="button"
                onClick={() => setEnvironment('sandbox')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  environment === 'sandbox'
                    ? 'bg-amber-600 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                <Database className="w-4 h-4 inline mr-1" />
                Sandbox
              </button>
            </div>
          )}
        </div>

        {isForgotPassword ? (
          <>
            <h2 className="text-2xl font-semibold text-center mb-6 text-gray-800">
              Reset Password
            </h2>
            <ForgotPasswordFlow
              onBack={() => {
                setIsForgotPassword(false);
                setError(null);
              }}
            />
          </>
        ) : (
          <>
            <h2 className="text-2xl font-semibold text-center mb-6 text-gray-800">
              {isSignUp ? 'Create Account' : 'Sign In'}
            </h2>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start">
                <AlertCircle className="w-5 h-5 text-red-600 mr-2 flex-shrink-0 mt-0.5" />
                <span className="text-sm text-red-800">{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
              placeholder="••••••••"
              minLength={6}
            />
          </div>

          {isSignUp && (
            <>
              <div>
                <label htmlFor="securityQuestion" className="block text-sm font-medium text-gray-700 mb-1">
                  Security Question
                </label>
                <select
                  id="securityQuestion"
                  value={securityQuestion}
                  onChange={(e) => setSecurityQuestion(e.target.value)}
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
                <label htmlFor="securityAnswer" className="block text-sm font-medium text-gray-700 mb-1">
                  Answer
                </label>
                <input
                  id="securityAnswer"
                  type="text"
                  value={securityAnswer}
                  onChange={(e) => setSecurityAnswer(e.target.value)}
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                  placeholder="Your answer"
                />
              </div>
            </>
          )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-rose-800 text-white rounded-lg font-semibold hover:bg-rose-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Loading...' : isSignUp ? 'Sign Up' : 'Sign In'}
              </button>
            </form>
          </>
        )}

        <div className="mt-6 text-center space-y-2">
          {!isForgotPassword && !isSignUp && (
            <button
              type="button"
              onClick={() => {
                setIsForgotPassword(true);
                setError(null);
              }}
              className="text-rose-800 hover:text-rose-900 text-sm font-medium block w-full"
            >
              Forgot password?
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (isForgotPassword) {
                setIsForgotPassword(false);
              } else {
                setIsSignUp(!isSignUp);
              }
              setError(null);
            }}
            className="text-rose-800 hover:text-rose-900 text-sm font-medium block w-full"
          >
            {isForgotPassword ? 'Back to sign in' : isSignUp ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
          </button>
        </div>
      </div>
    </div>
  );
}
