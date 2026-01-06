import { useState } from 'react';
import { Search, X } from 'lucide-react';
import { useSupabase } from '../lib/supabase';
import type { COC, Manifest, WorkOrder } from '../types';

interface SearchResult {
  type: 'strain' | 'work_order' | 'package_tag';
  coc?: COC;
  manifest?: Manifest;
  workOrder?: WorkOrder;
}

interface SearchBarProps {
  onResultSelect: (result: SearchResult) => void;
}

export default function SearchBar({ onResultSelect }: SearchBarProps) {
  const supabase = useSupabase();
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);

  const handleSearch = async (term: string) => {
    setSearchTerm(term);

    if (term.trim().length < 2) {
      setResults([]);
      setShowResults(false);
      return;
    }

    setLoading(true);
    setShowResults(true);
    const searchResults: SearchResult[] = [];

    try {
      const { data: strainData, error: strainError } = await supabase
        .from('cocs')
        .select(`
          *,
          manifests!inner(
            *,
            work_orders!inner(*)
          )
        `)
        .ilike('strain_name', `%${term}%`)
        .eq('completed', false);

      if (strainError) {
        console.error('Strain search error:', strainError);
      }

      if (strainData) {
        for (const coc of strainData) {
          const manifest = (coc as any).manifests;
          const workOrder = manifest.work_orders;
          searchResults.push({
            type: 'strain',
            coc: coc as COC,
            manifest: manifest as Manifest,
            workOrder: workOrder as WorkOrder,
          });
        }
      }

      const { data: allWOs, error: woListError } = await supabase
        .from('work_orders')
        .select('*')
        .ilike('name', `%${term}%`);

      if (woListError) {
        console.error('Work order list error:', woListError);
      }

      if (allWOs && allWOs.length > 0) {
        for (const wo of allWOs) {
          const { data: woData, error: woError } = await supabase
            .from('work_orders')
            .select(`
              *,
              manifests:manifests(
                *,
                cocs:cocs(*)
              )
            `)
            .eq('id', wo.id)
            .maybeSingle();

          if (woError) {
            console.error('Work order search error:', woError);
          }

          if (woData) {
            searchResults.push({
              type: 'work_order',
              workOrder: woData as WorkOrder,
            });
          }
        }
      }

      const { data: tagData, error: tagError } = await supabase
        .from('cocs')
        .select(`
          *,
          manifests!inner(
            *,
            work_orders!inner(*)
          )
        `)
        .eq('package_tag', term)
        .maybeSingle();

      if (tagError) {
        console.error('Package tag search error:', tagError);
      }

      if (tagData) {
        const manifest = (tagData as any).manifests;
        const workOrder = manifest.work_orders;
        searchResults.push({
          type: 'package_tag',
          coc: tagData as COC,
          manifest: manifest as Manifest,
          workOrder: workOrder as WorkOrder,
        });
      }

      setResults(searchResults);
    } catch (error) {
      console.error('Search error:', error);
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const clearSearch = () => {
    setSearchTerm('');
    setResults([]);
    setShowResults(false);
  };

  return (
    <div className="relative w-full max-w-2xl">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => handleSearch(e.target.value)}
          onFocus={() => searchTerm.length >= 2 && setShowResults(true)}
          placeholder="Search by Strain, Work Order, or Package Tag..."
          className="w-full pl-10 pr-10 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent"
        />
        {searchTerm && (
          <button
            onClick={clearSearch}
            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {showResults && (
        <div className="absolute z-50 w-full mt-2 bg-white rounded-lg shadow-xl border border-gray-200 max-h-96 overflow-y-auto">
          {loading ? (
            <div className="p-4 text-center text-gray-600">Searching...</div>
          ) : results.length === 0 ? (
            <div className="p-4 text-center text-gray-600">No results found</div>
          ) : (
            <div className="divide-y divide-gray-100">
              {results.map((result, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    onResultSelect(result);
                    clearSearch();
                  }}
                  className="w-full p-4 text-left hover:bg-rose-50 transition-colors"
                >
                  {result.type === 'strain' && result.coc && (
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-1 bg-slate-100 text-slate-900 text-xs font-medium rounded">
                          STRAIN
                        </span>
                        <span className="font-semibold text-gray-900">{result.coc.strain_name}</span>
                      </div>
                      <div className="text-sm text-gray-600">
                        WO: {result.workOrder?.name} • Manifest: {result.manifest?.manifest_number}
                      </div>
                      {result.coc.package_tag && (
                        <div className="text-sm text-gray-500">Tag: {result.coc.package_tag}</div>
                      )}
                    </div>
                  )}
                  {result.type === 'work_order' && result.workOrder && (
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-1 bg-rose-100 text-rose-900 text-xs font-medium rounded">
                          WORK ORDER
                        </span>
                        <span className="font-semibold text-gray-900">{result.workOrder.name}</span>
                      </div>
                      <div className="text-sm text-gray-600">
                        Facility: {result.workOrder.facility}
                      </div>
                    </div>
                  )}
                  {result.type === 'package_tag' && result.coc && (
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-1 bg-purple-100 text-purple-800 text-xs font-medium rounded">
                          PACKAGE TAG
                        </span>
                        <span className="font-semibold text-gray-900">{result.coc.package_tag}</span>
                      </div>
                      <div className="text-sm text-gray-600">
                        Strain: {result.coc.strain_name} • WO: {result.workOrder?.name}
                      </div>
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
