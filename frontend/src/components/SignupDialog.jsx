import { useEffect, useRef, useState } from "react";
import { parsePhoneNumberFromString } from "libphonenumber-js";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function SignupDialog({ onDismiss, onRegistered }) {
    const dialogRef = useRef(null);
    const [states, setStates] = useState([]);
    const [statesError, setStatesError] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [phoneError, setPhoneError] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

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
                    setStatesError("Could not load German states. Refresh to try again.");
                }
            }
        }

        loadStates();
        return () => controller.abort();
    }, []);

    function dismiss() {
        dialogRef.current?.close();
        onDismiss();
    }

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
                const message =
                    typeof body?.detail === "string"
                        ? body.detail
                        : firstIssue?.msg ?? "Could not create your account.";

                setError(message);
                return;
            }
        } catch {
            setError("Could not connect to EventPro. Check that backend is running.");
            return;
        } finally {
            setSubmitting(false);
        }

        dialogRef.current?.close();
        onRegistered();
    }

    return (
        <dialog
            ref={dialogRef}
            className="signup-dialog"
            aria-labelledby="signup-heading"
            onCancel={(event) => {
                event.preventDefault();
                dismiss();
            }}
        >
            <button
                type="button"
                className="signup-dialog-close"
                aria-label="Close signup"
                onClick={dismiss}
            >
                ×
            </button>

            <form onSubmit={handleSignup}>
                <h2 id="signup-heading">Create account</h2>

                <label>
                    First name
                    <input
                        name="first_name"
                        autoComplete="given-name"
                        maxLength={60}
                        required
                    />
                </label>

                <label>
                    Last name
                    <input
                        name="last_name"
                        autoComplete="family-name"
                        maxLength={60}
                        required
                    />
                </label>

                <label>
                    Date of birth
                    <input name="dob" type="date" autoComplete="bday" required />
                </label>

                <label>
                    Phone number
                    <input
                        name="phone_number"
                        type="tel"
                        autoComplete="tel"
                        placeholder="+4915123456789"
                        maxLength={16}
                        required
                        onChange={(e) => {
                            const value = e.target.value.trim();
                            if (!value) {
                                setPhoneError("");
                                return;
                            }
                            const parsed = parsePhoneNumberFromString(value, "DE");
                            if (!parsed || !parsed.isValid() || parsed.country !== "DE") {
                                setPhoneError("Enter a valid German number, e.g. +4915123456789");
                            } else {
                                setPhoneError("");
                            }
                        }}
                    />
                    {phoneError && <p role="alert">{phoneError}</p>}
                </label>

                <label>
                    State
                    <select
                        name="state"
                        defaultValue=""
                        required
                        disabled={states.length === 0}
                    >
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

                <label>
                    Email
                    <input name="email" type="email" autoComplete="email" required />
                </label>

                <label>
                    Password
                    <div className="password-field">
                        <input
                            name="password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="new-password"
                            minLength={15}
                            maxLength={128}
                            required
                        />
                        <button
                            type="button"
                            className="password-toggle"
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            onClick={() => setShowPassword((prev) => !prev)}
                        >
                            {showPassword ? "🙈" : "👁️"}
                        </button>
                    </div>
                </label>

                <label>
                    Confirm password
                    <div className="password-field">
                        <input
                            name="confirm_password"
                            type={showConfirmPassword ? "text" : "password"}
                            autoComplete="new-password"
                            minLength={15}
                            maxLength={128}
                            required
                        />
                        <button
                            type="button"
                            className="password-toggle"
                            aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                            onClick={() => setShowConfirmPassword((prev) => !prev)}
                        >
                            {showConfirmPassword ? "🙈" : "👁️"}
                        </button>
                    </div>
                </label>

                <button type="submit" disabled={submitting || states.length === 0 || Boolean(phoneError)}>
                    {submitting ? "Creating account…" : "Create account"}
                </button>

                {error && <p role="alert">{error}</p>}
            </form>
        </dialog>
    );
}