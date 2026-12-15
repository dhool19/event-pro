import { useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const eventDate = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
});

const ticketPrice = new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: "EUR",
});

export default function PublicEvents({ onSelectEvent }) {
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [eventPeriod, setEventPeriod] = useState("upcoming");

    const showingPast = eventPeriod === "past";
    const endpoint = showingPast ? "/events/past-events" : "/events";

    useEffect(() => {
        const controller = new AbortController();

        setLoading(true);
        setError("");

        async function loadEvents() {
            try {
                const response = await fetch(`${API_BASE_URL}${endpoint}`, {
                    signal: controller.signal,
                });

                if (!response.ok) throw new Error("Could not load events.");
                setEvents(await response.json());
            } catch {
                if (!controller.signal.aborted) {
                    setError("Could not load events. Refresh the page to try again.");
                }
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }

        loadEvents();
        return () => controller.abort();
    }, [endpoint]);

    return (
        <section className="public-events" aria-labelledby="events-heading">
            <div className="event-period-switch" role="group" aria-label="Event period">
                <button
                    type="button"
                    aria-pressed={!showingPast}
                    onClick={() => setEventPeriod("upcoming")}
                >
                    Upcoming
                </button>

                <button
                    type="button"
                    aria-pressed={showingPast}
                    onClick={() => setEventPeriod("past")}
                >
                    Past events
                </button>
            </div>

            <h2 id="events-heading">
                {showingPast ? "Past events" : "Upcoming events"}
            </h2>

            {loading && <p role="status">Loading events…</p>}
            {error && <p role="alert">{error}</p>}
            {!loading && !error && events.length === 0 && (
                <p className="empty-state">
                    {showingPast ? "No past events yet." : "No upcoming events yet."}
                </p>
            )}

            <div className="event-grid">
                {events.map((event) => (
                    <article className="event-card" key={event.id}>
                        <h3>{event.title}</h3>
                        <time dateTime={event.starts_at}>
                            {eventDate.format(new Date(event.starts_at))}
                        </time>
                        <p>{event.venue_name}, {event.city}</p>
                        <p className="event-price">
                            {event.price_cents === 0
                                ? "Free"
                                : ticketPrice.format(event.price_cents / 100)}
                        </p>
                        {!showingPast && (
                            <button
                                type="button"
                                onClick={() => onSelectEvent(event.id)}
                            >
                                View event <span aria-hidden="true">↗</span>
                            </button>
                        )}
                    </article>
                ))}
            </div>
        </section>
    );
}