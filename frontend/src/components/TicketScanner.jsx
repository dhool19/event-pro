import { useRef, useState } from "react";
import { Scanner } from "@yudiel/react-qr-scanner";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function TicketScanner({ eventId, accessToken }) {
    const submitted = useRef(false);
    const [paused, setPaused] = useState(false);
    const [checking, setChecking] = useState(false);
    const [message, setMessage] = useState("");

    async function handleScan(codes) {
        const qrToken = codes[0]?.rawValue?.trim();
        if (!qrToken || submitted.current) return;

        submitted.current = true;
        setPaused(true);

        if (!/^[A-Za-z0-9_-]{43}$/.test(qrToken)) {
            setMessage("This QR code is not an EventPro ticket.");
            return;
        }

        setChecking(true);
        setMessage("Checking ticket…");

        try {
            const response = await fetch(
                `${API_BASE_URL}/organizer/events/${eventId}/check-in`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ qr_token: qrToken }),
                },
            );

            const data = await response.json().catch(() => null);

            if (response.ok) {
                setMessage(`Ticket #${data.ticket_id} checked in.`);
            } else if (response.status === 401) {
                setMessage("Please sign in again.");
            } else {
                setMessage(
                    typeof data?.detail === "string" ? data.detail : "Check-in failed.",
                );
            }
        } catch {
            setMessage("Could not confirm check-in. Check your connection and scan again.");
        } finally {
            setChecking(false);
        }
    }

    function scanNext() {
        submitted.current = false;
        setMessage("");
        setPaused(false);
    }

    return (
        <div className="event-card">
            <Scanner
                formats={["qr_code"]}
                constraints={{ facingMode: { ideal: "environment" } }}
                paused={paused}
                onScan={handleScan}
                onError={() => setMessage("Camera unavailable. Check your browser permissions.")}
            />

            {message && <p role="status">{message}</p>}

            {paused && (
                <button type="button" onClick={scanNext} disabled={checking}>
                    Scan next ticket
                </button>
            )}
        </div>
    );
}