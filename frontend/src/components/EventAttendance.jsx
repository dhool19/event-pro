import { useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function EventAttendance({ event, accessToken, onBack }) {
    const [summary, setSummary] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [refreshVersion, setRefreshVersion] = useState(0);

    useEffect(() => {
        const controller = new AbortController();

        async function loadAttendance() {
            try {
                const response = await fetch(
                    `${API_BASE_URL}/organizer/events/${event.id}/attendance`,
                    {
                        headers: { Authorization: `Bearer ${accessToken}` },
                        signal: controller.signal,
                    },
                );

                if (!response.ok) {
                    throw new Error(
                        response.status === 401
                            ? "Please sign in again to view attendance."
                            : "Could not load attendance. Try refreshing.",
                    );
                }

                const data = await response.json();
                if (!controller.signal.aborted) setSummary(data);
            } catch (error) {
                if (!controller.signal.aborted) setError(error.message);
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }

        loadAttendance();
        return () => controller.abort();
    }, [event.id, accessToken, refreshVersion]);

    function refreshAttendance() {
        setError("");
        setLoading(true);
        setRefreshVersion((version) => version + 1);
    }

    return (
        <section aria-labelledby="attendance-heading">
            <button type="button" onClick={onBack}>Back to dashboard</button>
            <h2 id="attendance-heading">Attendance</h2>
            <p>{event.title}</p>

            <button type="button" onClick={refreshAttendance} disabled={loading}>
                {loading ? "Loading attendance…" : "Refresh attendance"}
            </button>

            {error && <p role="alert">{error}</p>}

            {summary && (
                <dl className="event-grid attendance-grid" aria-busy={loading}>
                    <div className="event-card">
                        <dt>Booked</dt>
                        <dd>{summary.booked}</dd>
                    </div>
                    <div className="event-card">
                        <dt>Checked in</dt>
                        <dd>{summary.checked_in}</dd>
                    </div>
                    <div className="event-card">
                        <dt>Not yet checked in</dt>
                        <dd>{summary.not_checked_in}</dd>
                    </div>
                </dl>
            )}
        </section>
    );
}