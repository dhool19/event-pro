import { useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function SignupForm({ onRegistered, onBack }) {
    const [states, setStates] = useState([]);
    const [statesError, setStatesError] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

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
                    setStatesError("Could not load German states. Refresh to try again.");
                }
            }
        }

        loadStates();
        return () => controller.abort();
    }, []);

    async function handleSignup(event) {
        event.preventDefault();
        const payload = Object.fromEntries(new FormData(event.currentTarget));
        setError("");
        setSubmitting(true);

        try {
            const response = await fetch(`${API_BASE_URL}/auth/register`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                const body = await response.json().catch(() => null);
                const firstIssue = Array.isArray(body?.detail) ? body.detail[0] : null;
                const message = typeof body?.detail === "string"
                    ? body.detail
                    : firstIssue?.msg ?? "Could not create your account.";
                setError(message);
                return;
            }

            onRegistered();
        } catch {
            setError("Could not connect to EventPro. Check that FastAPI is running.");
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <form onSubmit={handleSignup}>
            <h2>Create account</h2>

            <label>First name <input name="first_name" autoComplete="given-name" maxLength={60} required /></label>
            <label>Last name <input name="last_name" autoComplete="family-name" maxLength={60} required /></label>
            <label>Date of birth <input name="dob" type="date" autoComplete="bday" required /></label>
            <label>Phone number <input name="phone_number" type="tel" autoComplete="tel" placeholder="+4915123456789" required /></label>

            <label>
                State
                <select name="state" defaultValue="" required disabled={states.length === 0}>
                    <option value="" disabled>Choose your state</option>
                    {states.map(({ value, label }) => (
                        <option key={value} value={value}>{label}</option>
                    ))}
                </select>
            </label>
            {statesError && <p role="alert">{statesError}</p>}

            <label>
                Account type
                <select name="role" defaultValue="" required>
                    <option value="" disabled>Choose an account type</option>
                    <option value="attendee">Attendee</option>
                    <option value="organizer">Organizer</option>
                </select>
            </label>

            <label>Email <input name="email" type="email" autoComplete="email" required /></label>
            <label>Password <input name="password" type="password" autoComplete="new-password" minLength={15} maxLength={128} required /></label>

            <button type="submit" disabled={submitting || states.length === 0}>
                {submitting ? "Creating account…" : "Create account"}
            </button>
            {error && <p role="alert">{error}</p>}
        </form>
    );
}