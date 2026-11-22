import { useState, useEffect } from 'react';

/**
 * Custom hook to debounce rapidly changing values (such as search & autocomplete inputs).
 * Prevents redundant network calls and expensive list filtering on every keystroke.
 *
 * @param value The raw input value
 * @param delayMs Debounce delay in milliseconds (default 300ms)
 */
export function useDebounce<T>(value: T, delayMs: number = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delayMs]);

  return debouncedValue;
}
