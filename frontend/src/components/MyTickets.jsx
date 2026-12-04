import { useEffect, useState } from "react";
import TicketDownloadButton from "./TicketDownloadButton";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function MyTickets({ accessToken, buyerName, onBack }) {
    const [bookings, setBookings] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function loadBookings() {
            try {
                const response = await fetch(`${API_BASE_URL}/me/registrations`, {
                    headers: { Authorization: `Bearer ${accessToken}` },
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error(
                        response.status === 401
                            ? "Please sign in again to view your tickets."
                            : "Could not load your bookings.",
                    );
                }

                setBookings(await response.json());
            } catch (error) {
                if (!controller.signal.aborted) setError(error.message);
            }
        }

        loadBookings();
        return () => controller.abort();
    }, [accessToken]);

    return (
        <section aria-labelledby="my-tickets-heading">
            <button type="button" onClick={onBack}>Back to events</button>
            <h2 id="my-tickets-heading">My Tickets</h2>

            {error && <p role="alert">{error}</p>}
            {!bookings && !error && <p role="status">Loading your bookings…</p>}
            {bookings?.length === 0 && <p>You haven’t booked any tickets yet.</p>}

            <div className="event-grid">
                {bookings?.map((booking) => (
                    <article className="event-card" key={booking.id}>
                        <h3>{booking.event_title}</h3>
                        <p>
                            {booking.quantity} {booking.quantity === 1 ? "ticket" : "tickets"}
                            {" · "}{booking.status}
                        </p>
                        {booking.can_download && (
                            <TicketDownloadButton
                                registrationId={booking.id}
                                accessToken={accessToken}
                                buyerName={buyerName}
                            />
                        )}
                    </article>
                ))}
            </div>
        </section>
    );
}