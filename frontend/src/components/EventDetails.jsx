import { useEffect, useState } from "react";
import EventLocationMap from "./EventLocationMap";
import TicketDownloadButton from "./TicketDownloadButton";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
});

const priceFormatter = new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: "EUR",
});

export default function EventDetails({ eventId, accessToken, buyerName, onBack }) {
    const [event, setEvent] = useState(null);
    const [loadError, setLoadError] = useState("");
    const [bookingError, setBookingError] = useState("");
    const [booking, setBooking] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        const controller = new AbortController();

        async function loadEvent() {
            try {
                const response = await fetch(`${API_BASE_URL}/events/${eventId}`, {
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error(
                        response.status === 404
                            ? "This event is no longer available."
                            : "Could not load the event.",
                    );
                }

                setEvent(await response.json());
            } catch (error) {
                if (!controller.signal.aborted) setLoadError(error.message);
            }
        }

        loadEvent();
        return () => controller.abort();
    }, [eventId]);

    async function handleBooking(formEvent) {
        formEvent.preventDefault();
        if (submitting || booking) return;

        const quantity = Number(new FormData(formEvent.currentTarget).get("quantity"));
        setBookingError("");
        setSubmitting(true);

        try {
            const response = await fetch(
                `${API_BASE_URL}/events/${eventId}/registrations`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ quantity }),
                },
            );

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                const detail = typeof data?.detail === "string" ? data.detail : null;
                setBookingError(
                    response.status === 401
                        ? "Please sign in again to book tickets."
                        : detail ?? "Could not complete the booking.",
                );
                return;
            }

            setBooking({ id: data.id, quantity: data.quantity ?? quantity });
        } catch {
            setBookingError("Could not reach EventPro. Try again.");
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <section className="event-detail" aria-label="Event details">
            <button type="button" className="back-arrow" onClick={onBack} disabled={submitting} aria-label="Back to events" title="Back to events">
                <span aria-hidden="true">←</span>
            </button>

            {loadError && <p role="alert">{loadError}</p>}
            {!event && !loadError && <p role="status">Loading event…</p>}

            {event && (
                <>
                    <h2>{event.title}</h2>
                    <p className="event-description">{event.description}</p>

                    <dl>
                        <dt>Starts</dt>
                        <dd>{dateFormatter.format(new Date(event.starts_at))}</dd>
                        <dt>Ends</dt>
                        <dd>{dateFormatter.format(new Date(event.ends_at))}</dd>
                        <dt>Venue</dt>
                        <dd>
                            {event.venue_name}<br />
                            {event.address_line1}<br />
                            {event.postal_code} {event.city}
                        </dd>
                        <dt>Price</dt>
                        <dd>
                            {event.price_cents === 0
                                ? "Free"
                                : priceFormatter.format(event.price_cents / 100)}
                        </dd>
                    </dl>

                    {event.latitude != null && event.longitude != null && (
                        <section aria-label="Venue location">
                            <EventLocationMap pin={event} />
                            <a
                                href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                                    `${event.latitude},${event.longitude}`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                Get directions
                            </a>
                        </section>
                    )}

                    {booking ? (
                        <>
                            <p role="status">
                                Booking #{booking.id} confirmed. {booking.quantity}{" "}
                                {booking.quantity === 1 ? "ticket" : "tickets"} reserved.
                            </p>

                            {accessToken && (
                                <TicketDownloadButton
                                    registrationId={booking.id}
                                    accessToken={accessToken}
                                    buyerName={buyerName}
                                />
                            )}
                        </>
                    ) : event.price_cents !== 0 ? (
                        <p>Online booking for paid events is currently unavailable.</p>
                    ) : !accessToken ? (
                        <p>Sign in to book tickets.</p>
                    ) : (
                        <form className="ticket-booking" onSubmit={handleBooking}>
                            <label>
                                Number of tickets
                                <input name="quantity" type="number" min="1" step="1" defaultValue="1" required />
                            </label>
                            <button type="submit" disabled={submitting}>
                                {submitting ? "Booking…" : "Book tickets"}
                            </button>
                            {bookingError && <p role="alert">{bookingError}</p>}
                        </form>
                    )}
                </>
            )}
        </section>
    );
}