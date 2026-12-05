import { useEffect, useState, useRef } from "react";
import CreateEventDialog from "./CreateEventDialog";
import TicketScanner from "./TicketScanner";
import EventAttendance from "./EventAttendance";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function OrganizerDashboard({ accessToken, onBack }) {
    const [events, setEvents] = useState(null);
    const [loadError, setLoadError] = useState("");
    const [publishError, setPublishError] = useState("");
    const [publishingId, setPublishingId] = useState(null);
    const [message, setMessage] = useState("");
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [editingEvent, setEditingEvent] = useState(null);
    const [scanningEvent, setScanningEvent] = useState(null);
    const [attendanceEvent, setAttendanceEvent] = useState(null);
    const [cancellingEventId, setCancellingEventId] = useState(null);
    const [cancelError, setCancelError] = useState("");
    const cancelDialogRef = useRef(null);
    const [eventToCancel, setEventToCancel] = useState(null);

    useEffect(() => {
        const controller = new AbortController();

        async function loadEvents() {
            try {
                const response = await fetch(`${API_BASE_URL}/organizer/events/`, {
                    headers: { Authorization: `Bearer ${accessToken}` },
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error(
                        response.status === 401
                            ? "Please sign in again."
                            : "Could not load your events.",
                    );
                }

                setEvents(await response.json());
            } catch (error) {
                if (!controller.signal.aborted) setLoadError(error.message);
            }
        }

        loadEvents();
        return () => controller.abort();
    }, [accessToken]);

    useEffect(() => {
        const dialog = cancelDialogRef.current;

        if (eventToCancel && dialog && !dialog.open) {
            dialog.showModal();
        }
    }, [eventToCancel]);

    async function publishEvent(eventId) {
        setPublishingId(eventId);
        setPublishError("");
        setMessage("");

        try {
            const response = await fetch(
                `${API_BASE_URL}/organizer/events/${eventId}/publish`,
                {
                    method: "POST",
                    headers: { Authorization: `Bearer ${accessToken}` },
                },
            );
            const data = await response.json().catch(() => null);

            if (!response.ok) {
                setPublishError(
                    response.status === 401
                        ? "Please sign in again."
                        : typeof data?.detail === "string"
                            ? data.detail
                            : "Could not publish the event.",
                );
                return;
            }

            setEvents((current) =>
                current.map((event) => (event.id === eventId ? data : event)),
            );
            setMessage(`${data.title} is now published.`);
        } catch {
            setPublishError("Could not reach EventPro. Try again.");
        } finally {
            setPublishingId(null);
        }
    }

    async function cancelEvent() {
        if (!eventToCancel) return;
        const event = eventToCancel;

        setCancellingEventId(event.id);
        setCancelError("");
        setMessage("");

        try {
            const response = await fetch(
                `${API_BASE_URL}/organizer/events/${event.id}/cancel`,
                {
                    method: "POST",
                    headers: { Authorization: `Bearer ${accessToken}` },
                },
            );
            const data = await response.json().catch(() => null);

            if (!response.ok) {
                setCancelError(
                    typeof data?.detail === "string" ? data.detail : "Could not cancel the event.",
                );
                return;
            }

            setEvents((current) =>
                current.map((item) => (item.id === event.id ? data : item)),
            );
            setMessage(`${event.title} was cancelled.`);

            cancelDialogRef.current?.close();
            setEventToCancel(null);

        } catch {
            setCancelError("Could not confirm cancellation. Reopen the dashboard to check the event status.");
        } finally {
            setCancellingEventId(null);
        }
    }

    if (attendanceEvent) {
        return (
            <EventAttendance
                key={attendanceEvent.id}
                event={attendanceEvent}
                accessToken={accessToken}
                onBack={() => setAttendanceEvent(null)}
            />
        );
    }

    if (scanningEvent) {
        return (
            <section aria-labelledby="check-in-heading">
                <button type="button" onClick={() => setScanningEvent(null)}>
                    Back to dashboard
                </button>

                <h2 id="check-in-heading">Ticket check-in</h2>
                <p>{scanningEvent.title}</p>

                <TicketScanner
                    key={scanningEvent.id}
                    eventId={scanningEvent.id}
                    accessToken={accessToken}
                />
            </section>
        );
    }

    return (
        <section aria-labelledby="organizer-heading">
            <button type="button" onClick={onBack}>Back to events</button>
            <h2 id="organizer-heading">Organizer Dashboard</h2>
            <button
                type="button"
                onClick={() => {
                    setMessage("");
                    setEditingEvent(null);
                    setShowCreateForm(true);
                }}
                className="primary-button"
                disabled={!events}
            >
                Create event
            </button>

            {showCreateForm && (
                <CreateEventDialog
                    key={editingEvent?.id ?? "new"}
                    accessToken={accessToken}
                    initialEvent={editingEvent}
                    onDismiss={() => {
                        setShowCreateForm(false);
                        setEditingEvent(null);
                    }}
                    onSaved={(savedEvent) => {
                        setEvents((current) =>
                            editingEvent
                                ? current.map((event) => event.id === savedEvent.id ? savedEvent : event)
                                : [savedEvent, ...(current ?? [])],
                        );
                        setPublishError("");
                        setMessage(editingEvent ? "Draft updated." : "Event saved as a draft.");
                        setShowCreateForm(false);
                        setEditingEvent(null);
                    }}
                />
            )}

            {loadError && <p role="alert">{loadError}</p>}
            {publishError && <p role="alert">{publishError}</p>}
            {message && <p role="status">{message}</p>}
            {!events && !loadError && <p role="status">Loading events…</p>}
            {events?.length === 0 && <p>There are no events to manage yet.</p>}

            <div className="event-grid">
                {events?.map((event) => (
                    <article className="event-card" key={event.id}>
                        <h3>{event.title}</h3>
                        <p className="event-status" data-status={event.status}> {event.status} </p>

                        <div className="event-form-actions">
                            {event.status === "draft" && (
                                <>
                                    <button
                                        type="button"
                                        disabled={publishingId !== null}
                                        onClick={() => publishEvent(event.id)}
                                    >
                                        {publishingId === event.id ? "Publishing…" : "Publish event"}
                                    </button>

                                    <button
                                        type="button"
                                        disabled={publishingId !== null}
                                        onClick={() => {
                                            setMessage("");
                                            setEditingEvent(event);
                                            setShowCreateForm(true);
                                        }}
                                    >
                                        Edit draft
                                    </button>
                                </>
                            )}

                            {event.status === "published" && (
                                <div className="event-form-actions">
                                    <button type="button" onClick={() => setScanningEvent(event)}>
                                        Scan tickets
                                    </button>
                                    <button type="button" onClick={() => setAttendanceEvent(event)}>
                                        View attendance
                                    </button>
                                    <button
                                        type="button"
                                        disabled={cancellingEventId !== null}
                                        onClick={() => {
                                            setCancelError("");
                                            setEventToCancel(event);
                                        }}
                                    >
                                        {cancellingEventId === event.id ? "Cancelling…" : "Cancel event"}
                                    </button>
                                </div>
                            )}
                        </div>
                    </article>
                ))}
            </div>

            {eventToCancel && (
                <dialog
                    ref={cancelDialogRef}
                    className="signup-dialog cancel-event-dialog"
                    aria-labelledby="cancel-event-title"
                    aria-describedby="cancel-event-description"
                    onCancel={(event) => {
                        event.preventDefault();
                        if (cancellingEventId === null) {
                            cancelDialogRef.current?.close();
                            setEventToCancel(null);
                        }
                    }}
                >
                    <h2 id="cancel-event-title">Cancel event?</h2>

                    <p id="cancel-event-description">
                        <strong>{eventToCancel.title}</strong> will be removed from Upcoming Events.
                        Existing ticket holders will see the cancellation in My Tickets.
                    </p>

                    {cancelError && <p role="alert" style={{ color: "red" }}>{cancelError}</p>}

                    <div className="modal-actions">
                        <button
                            type="button"
                            className="btn-secondary"
                            disabled={cancellingEventId !== null}
                            onClick={() => {
                                cancelDialogRef.current?.close();
                                setEventToCancel(null);
                            }}
                        >
                            Keep Event
                        </button>
                        <button
                            type="button"
                            className="btn-danger"
                            disabled={cancellingEventId !== null}
                            onClick={cancelEvent}
                        >
                            {cancellingEventId ? "Cancelling…" : "Yes, Cancel"}
                        </button>
                    </div>
                </dialog>
            )}
        </section>
    );
}