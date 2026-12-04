import { useEffect, useState } from "react";
import TicketDownloadButton from "./TicketDownloadButton";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function MyTickets({ accessToken, buyerName, onBack }) {
    const [bookings, setBookings] = useState(null);
    const [error, setError] = useState("");
    const [cancellingId, setCancellingId] = useState(null);
    const [bookingToCancel, setBookingToCancel] = useState(null);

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

    const handleCancelClick = (booking) => {
        if (cancellingId !== null) return;
        setBookingToCancel(booking);
    };

    // 2. Close the modal without doing anything
    const closeModal = () => {
        setBookingToCancel(null);
    };

    // 3. User clicked "Yes, Cancel" in the modal
    const confirmCancel = async () => {
        if (!bookingToCancel) return;

        const booking = bookingToCancel;
        setBookingToCancel(null); // Close modal immediately
        setError("");
        setCancellingId(booking.id);

        try {
            const response = await fetch(
                `${API_BASE_URL}/me/registrations/${booking.id}/cancel`,
                {
                    method: "POST",
                    headers: { Authorization: `Bearer ${accessToken}` },
                },
            );

            if (!response.ok) {
                const data = await response.json().catch(() => null);
                setError(
                    response.status === 401
                        ? "Please sign in again."
                        : typeof data?.detail === "string"
                            ? data.detail
                            : "Could not cancel this booking.",
                );
                return;
            }

            setBookings((current) =>
                current.map((item) =>
                    item.id === booking.id
                        ? { ...item, status: "cancelled", can_download: false }
                        : item,
                ),
            );
        } catch {
            setError("Could not confirm cancellation. Reopen My Tickets to check its status.");
        } finally {
            setCancellingId(null);
        }
    };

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
                        {booking.can_download && (
                            <button
                                type="button"
                                onClick={() => handleCancelClick(booking)}
                                disabled={cancellingId !== null}
                            >
                                {cancellingId === booking.id ? "Cancelling…" : "Cancel booking"}
                            </button>
                        )}
                    </article>
                ))}
            </div>

            {/* CUSTOM MODAL */}
            {bookingToCancel && (
                <div className="modal-overlay">
                    <div className="modal-content">
                        <h3>Cancel Tickets?</h3>
                        <p>
                            Are you sure you want to cancel all {bookingToCancel.quantity} ticket(s) for <strong>{bookingToCancel.event_title}</strong>?
                        </p>
                        <div className="modal-actions">
                            <button
                                type="button"
                                className="btn-secondary"
                                onClick={closeModal}
                            >
                                Keep Tickets
                            </button>
                            <button
                                type="button"
                                className="btn-danger"
                                onClick={confirmCancel}
                            >
                                Yes, Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}