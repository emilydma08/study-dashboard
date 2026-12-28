import { useEffect, useState } from 'react';

// Allows an empty or half-typed value while typing, but only passes on numbers in
// range. Goes back to the last good value on leaving the field. Whole numbers
// only, unless step is smaller than 1.
export default function NumberField({
  value,
  onChange,
  min = 1,
  max = 600,
  step = 1,
  className = '',
  ...rest
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);

  function handleChange(event) {
    setText(event.target.value);
    const number = Number(event.target.value);
    const allowed = step < 1 || Number.isInteger(number);
    if (event.target.value !== '' && allowed && number >= min && number <= max) onChange(number);
  }

  return (
    <input
      type="number"
      inputMode={step < 1 ? 'decimal' : 'numeric'}
      min={min}
      max={max}
      step={step}
      value={text}
      onChange={handleChange}
      onBlur={() => setText(String(value))}
      className={`field text-center font-serif text-xl ${className}`}
      {...rest}
    />
  );
}
