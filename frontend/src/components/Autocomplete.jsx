import { useEffect, useId, useRef, useState } from 'react';

export default function Autocomplete({
  value,
  options,
  onChange,
  onSelectionChange,
  placeholder,
  label,
  allowFreeText = false,
  loading = false,
  name
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const rootRef = useRef(null);

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, []);

  function selectOption(option) {
    onChange(option);
    onSelectionChange?.(true);
    setOpen(false);
  }

  const matches = options.filter((option) => (
    !value || String(option).toLowerCase().includes(String(value).toLowerCase())
  ));

  return (
    <div ref={rootRef} className="relative">
      {label && <span className="label">{label}</span>}
      <input
        className="field"
        name={name}
        value={value}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={open}
        aria-controls={id}
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          onChange(event.target.value);
          onSelectionChange?.(allowFreeText ? true : false);
          setOpen(true);
        }}
      />
      {open && (
        <div id={id} className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          {loading && <p className="px-3 py-2 text-sm text-muted">Đang tải...</p>}
          {!loading && !matches.length && <p className="px-3 py-2 text-sm text-muted">Không có gợi ý phù hợp</p>}
          {!loading && matches.map((option) => (
            <button
              type="button"
              key={option}
              className="block w-full px-3 py-2 text-left text-sm hover:bg-brand-50"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => selectOption(option)}
            >
              {option}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
