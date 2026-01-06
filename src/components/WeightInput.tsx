import { useState, forwardRef } from 'react';

interface WeightInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  helperText?: string;
  className?: string;
  unit?: 'g' | 'lbs';
  onUnitChange?: (unit: 'g' | 'lbs') => void;
  hideUnitToggle?: boolean;
}

const WeightInput = forwardRef<HTMLInputElement, WeightInputProps>(function WeightInput({
  label,
  value,
  onChange,
  placeholder = '0.00',
  required = false,
  helperText,
  className = '',
  unit: externalUnit,
  onUnitChange,
  hideUnitToggle = false
}, ref) {
  const [internalUnit, setInternalUnit] = useState<'g' | 'lbs'>('g');
  const unit = externalUnit !== undefined ? externalUnit : internalUnit;

  const gramsToLbs = (grams: number) => grams / 454;
  const lbsToGrams = (lbs: number) => lbs * 454;

  const toggleUnit = () => {
    const currentValue = parseFloat(value) || 0;
    const newUnit = unit === 'g' ? 'lbs' : 'g';

    if (externalUnit !== undefined && onUnitChange) {
      onUnitChange(newUnit);
    } else {
      if (internalUnit === 'g') {
        const lbsValue = gramsToLbs(currentValue);
        onChange(lbsValue.toFixed(2));
        setInternalUnit('lbs');
      } else {
        const gramsValue = lbsToGrams(currentValue);
        onChange(gramsValue.toFixed(2));
        setInternalUnit('g');
      }
    }
  };

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-2">
        <label className="block text-sm font-medium text-gray-700">
          {label} {required && '*'}
        </label>
        {!hideUnitToggle && (
          <button
            type="button"
            onClick={toggleUnit}
            className="text-xs px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded transition-colors font-medium"
          >
            Switch to {unit === 'g' ? 'lbs' : 'g'}
          </button>
        )}
      </div>
      <div className="relative">
        <input
          ref={ref}
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(e) => {
            const val = e.target.value;
            if (val === '' || /^\d*\.?\d*$/.test(val)) {
              onChange(val);
            }
          }}
          onWheel={(e) => e.currentTarget.blur()}
          required={required}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent pr-12"
          placeholder={placeholder}
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 font-medium">
          {unit}
        </span>
      </div>
      {helperText && (
        <p className="text-xs text-gray-500 mt-1">{helperText}</p>
      )}
    </div>
  );
});

export default WeightInput;
