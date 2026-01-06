import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { setSupabaseInstance } from './supabase';

type Environment = 'production' | 'sandbox';

interface EnvironmentContextType {
  environment: Environment;
  setEnvironment: (env: Environment) => void;
  supabase: SupabaseClient;
  isSandboxConfigured: boolean;
}

const EnvironmentContext = createContext<EnvironmentContextType | undefined>(undefined);

const PROD_URL = import.meta.env.VITE_SUPABASE_URL || '';
const PROD_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const SANDBOX_URL = import.meta.env.VITE_SANDBOX_SUPABASE_URL || '';
const SANDBOX_ANON_KEY = import.meta.env.VITE_SANDBOX_SUPABASE_ANON_KEY || '';

const isSandboxConfigured =
  SANDBOX_URL &&
  SANDBOX_ANON_KEY &&
  SANDBOX_URL !== 'YOUR_SANDBOX_URL_HERE' &&
  SANDBOX_ANON_KEY !== 'YOUR_SANDBOX_ANON_KEY_HERE';

const createSupabaseClient = (env: Environment): SupabaseClient => {
  if (env === 'sandbox' && isSandboxConfigured) {
    if (!SANDBOX_URL || !SANDBOX_ANON_KEY) {
      throw new Error('Sandbox Supabase credentials are not configured');
    }
    return createClient(SANDBOX_URL, SANDBOX_ANON_KEY, {
      auth: {
        storageKey: 'supabase-sandbox-auth',
        persistSession: true,
      }
    });
  }
  if (!PROD_URL || !PROD_ANON_KEY) {
    throw new Error('Production Supabase credentials are not configured. Please check your .env file.');
  }
  return createClient(PROD_URL, PROD_ANON_KEY, {
    auth: {
      storageKey: 'supabase-production-auth',
      persistSession: true,
    }
  });
};

export function EnvironmentProvider({ children }: { children: ReactNode }) {
  const [environment, setEnvironmentState] = useState<Environment>(() => {
    const saved = localStorage.getItem('environment');
    if (saved === 'sandbox' && isSandboxConfigured) {
      return 'sandbox';
    }
    return 'production';
  });

  const [initState, setInitState] = useState<{ supabase: SupabaseClient | null; error: string | null }>(() => {
    try {
      const client = createSupabaseClient(environment);
      setSupabaseInstance(client);
      return { supabase: client, error: null };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to initialize Supabase';
      console.error('Supabase initialization error:', errorMessage, err);
      return { supabase: null, error: errorMessage };
    }
  });

  const setEnvironment = (env: Environment) => {
    if (env === 'sandbox' && !isSandboxConfigured) {
      alert('Sandbox environment is not configured. Please add sandbox credentials to your .env file.');
      return;
    }
    setEnvironmentState(env);
    localStorage.setItem('environment', env);
    try {
      const newSupabase = createSupabaseClient(env);
      setSupabaseInstance(newSupabase);
      setInitState({ supabase: newSupabase, error: null });
      window.location.reload();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to initialize Supabase';
      console.error('Error switching environment:', errorMessage);
      setInitState({ supabase: null, error: errorMessage });
    }
  };

  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'environment' && e.newValue) {
        const newEnv = e.newValue as Environment;
        if (newEnv !== environment) {
          setEnvironmentState(newEnv);
          try {
            const newClient = createSupabaseClient(newEnv);
            setSupabaseInstance(newClient);
            setInitState({ supabase: newClient, error: null });
          } catch (err) {
            const errorMessage = err instanceof Error ? err.message : 'Failed to initialize Supabase';
            console.error('Error handling storage change:', errorMessage);
            setInitState({ supabase: null, error: errorMessage });
          }
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [environment]);

  if (initState.error || !initState.supabase) {
    return (
      <div className="min-h-screen bg-red-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-lg p-8 max-w-md">
          <h2 className="text-2xl font-bold text-red-900 mb-4">Configuration Error</h2>
          <p className="text-red-700 mb-4">{initState.error || 'Failed to initialize Supabase'}</p>
          <p className="text-sm text-gray-600">
            Please check that your environment variables are properly configured in the .env file.
          </p>
        </div>
      </div>
    );
  }

  return (
    <EnvironmentContext.Provider value={{
      environment,
      setEnvironment,
      supabase: initState.supabase,
      isSandboxConfigured
    }}>
      {children}
    </EnvironmentContext.Provider>
  );
}

export function useEnvironment() {
  const context = useContext(EnvironmentContext);
  if (!context) {
    throw new Error('useEnvironment must be used within EnvironmentProvider');
  }
  return context;
}
