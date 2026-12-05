import { useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function EventAttendance({ event, accessToken, onBack }) {
    const [summary, setSummary] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [refreshVersion, setRefreshVersion] = useState(0);
    const [bookings, setBookings] = useState([]);

    useEffect(() => {
        const controller = new AbortController();

        async function loadAttendance() {
            try {
                const eventUrl = `${API_BASE_URL}/organizer/events/${event.id}`;
                const options = {
                    headers: { Authorization: `Bearer ${accessToken}` },
                    signal: controller.signal,
                };

                const [summaryResponse, bookingsResponse] = await Promise.all([
                    fetch(`${eventUrl}/attendance`, options),
                    fetch(`${eventUrl}/registrations`, options),
                ]);

                if (summaryResponse.status === 401 || bookingsResponse.status === 401) {
                    throw new Error("Please sign in again to view attendance.");
                }

                if (!summaryResponse.ok || !bookingsResponse.ok) {
                    throw new Error("Could not load attendance. Try refreshing.");
                }

                const [summaryData, bookingData] = await Promise.all([
                    summaryResponse.json(),
                    bookingsResponse.json(),
                ]);

                if (!controller.signal.aborted) {
                    setSummary(summaryData);
                    setBookings(bookingData);
                }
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

            {summary && (
                <section aria-labelledby="bookings-heading">
                    <h3 id="bookings-heading">Bookings</h3>

                    {bookings.length === 0 ? (
                        <p>No confirmed bookings yet.</p>
                    ) : (
                        <div className="attendance-table-wrap">
                            <table className="attendance-table">
                                <thead>
                                    <tr>
                                        <th scope="col">Booked by</th>
                                        <th scope="col">Tickets booked</th>
                                        <th scope="col">Checked in</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {bookings.map((booking) => (
                                        <tr key={booking.registration_id}>
                                            <th scope="row">{booking.buyer_name}</th>
                                            <td>{booking.booked}</td>
                                            <td>{booking.checked_in}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            )}
        </section>
    );
}