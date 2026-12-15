import { useEffect, useRef, useState } from "react";
import EventLocationMap from "./EventLocationMap";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const LOCAL_TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

function toDateTimeInput(timestamp) {
    if (!timestamp) return "";

    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return "";

    const pad = (value) => String(value).padStart(2, "0");

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
        `T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function CreateEventDialog({ accessToken, initialEvent, onDismiss, onCreated, onSaved, }) {
    const isEditing = initialEvent !== null;
    const dialogRef = useRef(null);
    const [states, setStates] = useState([]);
    const [statesError, setStatesError] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [selectedState, setSelectedState] = useState(initialEvent?.state ?? "");

    const [address, setAddress] = useState(initialEvent?.address_line1 ?? "");
    const [city, setCity] = useState(initialEvent?.city ?? "");
    const [postalCode, setPostalCode] = useState(initialEvent?.postal_code ?? "");
    const [addressQuery, setAddressQuery] = useState("");
    const [suggestions, setSuggestions] = useState([]);
    const [addressError, setAddressError] = useState("");

    const [pin, setPin] = useState(() => {
        const latitude = initialEvent?.latitude;
        const longitude = initialEvent?.longitude;

        return latitude != null && longitude != null
            ? { latitude, longitude }
            : null;
    });

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog.open) dialog.showModal();
    }, []);

    useEffect(() => {
        const controller = new AbortController();

        async function loadStates() {
            try {
                const response = await fetch(`${API_BASE_URL}/locations/states`, {
                    signal: controller.signal,
                });

                if (!response.ok) throw new Error("Could not load states.");
                setStates(await response.json());
            } catch {
                if (!controller.signal.aborted) {
                    setStatesError("Could not load German states. Reopen the form to retry.");
                }
            }
        }

        loadStates();
        return () => controller.abort();
    }, []);

    useEffect(() => {
        const query = addressQuery.trim();
        if (query.length < 3) return;

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const params = new URLSearchParams({ q: query });
                const response = await fetch(
                    `${API_BASE_URL}/locations/address-suggestions?${params}`,
                    {
                        signal: controller.signal,
                        headers: { Authorization: `Bearer ${accessToken}` },
                    },
                );

                if (!response.ok) throw new Error("Address lookup failed.");
                const results = await response.json();

                if (!controller.signal.aborted) setSuggestions(results);
            } catch {
                if (!controller.signal.aborted) {
                    setAddressError("Suggestions are unavailable. Enter the address manually.");
                }
            }
        }, 350);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [addressQuery, accessToken]);

    function selectAddress(suggestion) {
        setAddress(suggestion.address_line1);
        setCity(suggestion.city);
        setPostalCode(suggestion.postal_code);
        setSelectedState(
            states.find(({ value }) => value === suggestion.state)?.value ?? "",
        );
        setPin({
            latitude: suggestion.latitude,
            longitude: suggestion.longitude,
        });
        setAddressQuery("");
        setSuggestions([]);
        setAddressError("");
    }

    function dismiss() {
        if (saving) return;
        dialogRef.current.close();
        onDismiss();
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (saving) return;

        setError("");

        const fields = Object.fromEntries(new FormData(event.currentTarget));
        const { price_euros, starts_at, ends_at, capacity, ...details } = fields;
        const startsAt = new Date(starts_at);
        const endsAt = new Date(ends_at);

        if (
            Number.isNaN(startsAt.getTime()) ||
            Number.isNaN(endsAt.getTime()) ||
            endsAt <= startsAt
        ) {
            setError("Enter a valid start time and an end time after it.");
            return;
        }

        const [euros, cents = ""] = price_euros.replace(",", ".").split(".");
        const priceCents = Number(euros) * 100 + Number(cents.padEnd(2, "0"));

        const payload = {
            ...details,
            starts_at: startsAt.toISOString(),
            ends_at: endsAt.toISOString(),
            capacity: Number(capacity),
            price_cents: priceCents,
            latitude: pin?.latitude ?? null,
            longitude: pin?.longitude ?? null,
        };

        if (isEditing) {
            if (starts_at === toDateTimeInput(initialEvent?.starts_at)) {
                delete payload.starts_at;
            }
            if (ends_at === toDateTimeInput(initialEvent?.ends_at)) {
                delete payload.ends_at;
            }
        }

        setSaving(true);
        let createdEvent;

        try {
            const endpoint = isEditing
                ? `/organizer/events/${initialEvent.id}`
                : "/organizer/events/create";

            const response = await fetch(`${API_BASE_URL}${endpoint}`, {
                method: isEditing ? "PATCH" : "POST",
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                const detail = data?.detail;
                const validationMessage = Array.isArray(detail) ? detail[0]?.msg : null;

                setError(
                    response.status === 401
                        ? "Please sign in again."
                        : typeof detail === "string"
                            ? detail
                            : validationMessage ?? "Could not save the draft.",
                );
                return;
            }

            if (!data?.id) {
                setError("The server returned an unexpected response. Check your dashboard before retrying.");
                return;
            }

            createdEvent = data;
        } catch {
            setError("Could not confirm the save. Check your connection and dashboard before retrying.");
            return;
        } finally {
            setSaving(false);
        }

        dialogRef.current.close();

        if (isEditing && onSaved) {
            onSaved(createdEvent);
        } else {
            onCreated(createdEvent);
        }
    }

    return (
        <dialog
            ref={dialogRef}
            className="signup-dialog create-event-dialog"
            aria-labelledby="create-event-heading"
            onCancel={(event) => {
                event.preventDefault();
                dismiss();
            }}
        >
            <button
                type="button"
                className="signup-dialog-close"
                aria-label="Close create event"
                onClick={dismiss}
                disabled={saving}
            >
                ×
            </button>

            <form className="create-event-form" onSubmit={handleSubmit}>
                <h2 id="create-event-heading">{isEditing ? "Edit draft" : "Create event"}</h2>

                <label>
                    Event title
                    <input name="title" maxLength={150} defaultValue={initialEvent?.title ?? ""} required />
                </label>

                <label>
                    Description
                    <textarea name="description" rows={4} maxLength={5000} defaultValue={initialEvent?.description ?? ""} required />
                </label>

                <fieldset>
                    <legend>Schedule ({LOCAL_TIME_ZONE})</legend>
                    <div className="event-form-grid">
                        <label>
                            Starts
                            <input name="starts_at" type="datetime-local" defaultValue={toDateTimeInput(initialEvent?.starts_at)} required />
                        </label>
                        <label>
                            Ends
                            <input name="ends_at" type="datetime-local" defaultValue={toDateTimeInput(initialEvent?.ends_at)} required />
                        </label>
                    </div>
                </fieldset>

                <label>
                    Venue name
                    <input name="venue_name" maxLength={200} defaultValue={initialEvent?.venue_name ?? ""} required />
                </label>

                <label>
                    Street address
                    <input
                        name="address_line1"
                        maxLength={300}
                        value={address}
                        onChange={(event) => {
                            const value = event.target.value;
                            setAddress(value);
                            setAddressQuery(value);
                            setSuggestions([]);
                            setAddressError("");
                            setPin(null);
                        }}
                        required
                    />
                </label>

                {suggestions.length > 0 && (
                    <div>
                        <ul aria-label="Address suggestions">
                            {suggestions.map((suggestion) => (
                                <li key={suggestion.id}>
                                    <button type="button" onClick={() => selectAddress(suggestion)}>
                                        {suggestion.label}
                                    </button>
                                </li>
                            ))}
                        </ul>
                        <small>Powered by Geoapify © OpenStreetMap contributors</small>
                    </div>
                )}
                {addressError && <p role="status">{addressError}</p>}

                <div className="event-form-grid">
                    <label>
                        City
                        <input
                            name="city"
                            maxLength={100}
                            value={city}
                            onChange={(event) => {
                                setCity(event.target.value);
                                setPin(null);
                            }}
                            required
                        />
                    </label>
                    <label>
                        Postal code
                        <input
                            name="postal_code"
                            inputMode="numeric"
                            pattern="[0-9]{5}"
                            maxLength={5}
                            value={postalCode}
                            onChange={(event) => {
                                setPostalCode(event.target.value);
                                setPin(null);
                            }}
                            required
                        />
                    </label>
                </div>

                <label>
                    State
                    <select
                        name="state"
                        value={selectedState}
                        onChange={(event) => {
                            setSelectedState(event.target.value);
                            setPin(null);
                        }}
                        disabled={states.length === 0}
                        required
                    >
                        <option value="" disabled>
                            {states.length ? "Choose a state" : "States unavailable"}
                        </option>
                        {states.map(({ value, label }) => (
                            <option key={value} value={value}>{label}</option>
                        ))}
                    </select>
                </label>

                {pin && (
                    <section aria-label="Venue location">
                        <p>Drag the pin to the venue entrance before saving.</p>
                        <EventLocationMap pin={pin} onPinChange={setPin} />
                    </section>
                )}

                <div className="event-form-grid">
                    <label>
                        Capacity
                        <input name="capacity" defaultValue={initialEvent?.capacity ?? ""} type="number" min="1" step="1" required />
                    </label>
                    <label>
                        Ticket price (€)
                        <input
                            name="price_euros"
                            inputMode="decimal"
                            defaultValue={initialEvent ? (initialEvent.price_cents / 100).toFixed(2) : "0"}
                            pattern="[0-9]{1,8}([.,][0-9]{1,2})?"
                            required
                        />
                    </label>
                </div>

                <p>Enter €0 for a free event.</p>
                {statesError && <p role="alert">{statesError}</p>}
                {error && <p role="alert">{error}</p>}

                <div className="event-form-actions">
                    <button type="submit" disabled={saving || states.length === 0}>
                        {saving ? "Saving…" : isEditing ? "Save changes" : "Save draft"}
                    </button>
                    <button type="button" onClick={dismiss} disabled={saving}>
                        Cancel
                    </button>
                </div>
            </form>
        </dialog>
    );
}