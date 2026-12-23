"use client";

import { useEffect, useRef, useState } from "react";

const ENDPOINT = "https://api.locationiq.com/v1/autocomplete";

export type LocationValue = {
  name: string;
  lat: number | null;
  lng: number | null;
};

type Suggestion = {
  place_id: string;
  display_name: string;
  display_place?: string;
  display_address?: string;
  lat: string;
  lon: string;
};

/**
 * Barbados-only place-autocomplete input wired to LocationIQ.
 * Falls back to a plain text input when the token isn't configured.
 *
 * Controlled: the parent owns the { name, lat, lng } value, so the fare map
 * can fill the field too. Typing clears lat/lng until a suggestion is chosen.
 */
export default function LocationAutocomplete({
  id,
  label,
  placeholder,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  placeholder?: string;
  value: LocationValue;
  onChange: (v: LocationValue) => void;
  error?: string;
}) {
  const token = process.env.NEXT_PUBLIC_LOCATIONIQ_TOKEN ?? "";
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(-1);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const request = useRef<AbortController>(undefined);

  // aria-activedescendant moves the highlight without moving DOM focus, so the
  // list will not scroll on its own.
  useEffect(() => {
    if (hi < 0) return;
    document.getElementById(`${id}-opt-${hi}`)?.scrollIntoView({ block: "nearest" });
  }, [hi, id]);

  // Drop the search under way, so a late reply can't reopen the list or replace newer results.
  function cancelSearch() {
    clearTimeout(timer.current);
    request.current?.abort();
  }

  // Set from outside (the fare board, the map, a new ride) or picked: only typing
  // gives a name with no pin.
  useEffect(() => {
    if (value.name && value.lat == null) return;
    cancelSearch();
    setSuggestions([]);
    setOpen(false);
  }, [value]);

  function fetchSuggestions(q: string) {
    if (!token || q.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const url = `${ENDPOINT}?key=${token}&q=${encodeURIComponent(q)}&countrycodes=bb&limit=6&dedupe=1&normalizecity=1&format=json`;
    const { signal } = (request.current = new AbortController());
    fetch(url, { signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((data: Suggestion[]) => {
        setSuggestions(Array.isArray(data) ? data : []);
        // The visitor may have moved on to another field.
        setOpen(document.activeElement?.id === id);
        setHi(-1);
      })
      .catch(() => !signal.aborted && setSuggestions([]));
  }

  function handleInput(next: string) {
    onChange({ name: next, lat: null, lng: null });
    cancelSearch();
    timer.current = setTimeout(() => fetchSuggestions(next), 250);
  }

  function pick(s: Suggestion) {
    const placeName = s.display_place
      ? `${s.display_place}${s.display_address ? `, ${s.display_address}` : ""}`
      : s.display_name;
    onChange({ name: placeName, lat: parseFloat(s.lat), lng: parseFloat(s.lon) });
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHi((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHi((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && hi >= 0) {
      e.preventDefault();
      pick(suggestions[hi]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={value.name}
        onChange={(e) => handleInput(e.target.value)}
        onFocus={() => value.name.length >= 2 && suggestions.length > 0 && setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        autoComplete="off"
        spellCheck={false}
        maxLength={500}
        placeholder={placeholder}
        aria-invalid={!!error}
        aria-describedby={error && `${id}-err`}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-listbox`}
        aria-autocomplete="list"
        aria-activedescendant={open && hi >= 0 ? `${id}-opt-${hi}` : undefined}
      />

      {open && suggestions.length > 0 && (
        <ul
          id={`${id}-listbox`}
          role="listbox"
          className="suggestions"
          // Keep the focus in the field, so a press on the list or its scroll bar does not close it.
          onMouseDown={(e) => e.preventDefault()}
        >
          {suggestions.map((s, i) => (
            <li
              key={s.place_id}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === hi}
              onMouseDown={() => pick(s)}
              onMouseEnter={() => setHi(i)}
            >
              <strong>{s.display_place ?? s.display_name}</strong>
              {s.display_address && <span className="hint">{s.display_address}</span>}
            </li>
          ))}
        </ul>
      )}
      <FieldError id={id} error={error} />
    </div>
  );
}

/** The message under a field. The field points at it with aria-describedby. */
export function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p className="err" id={`${id}-err`}>
      <span className="sr-only">Error: </span>
      {error}
    </p>
  );
}
