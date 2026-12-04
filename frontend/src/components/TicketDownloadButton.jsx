import { useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function TicketDownloadButton({ registrationId, accessToken, buyerName = "", }) {
    const [downloading, setDownloading] = useState(false);
    const [error, setError] = useState("");

    async function downloadTickets() {
        setError("");
        setDownloading(true);

        try {
            const response = await fetch(
                `${API_BASE_URL}/me/registrations/${registrationId}/tickets.pdf`,
                {
                    headers: { Authorization: `Bearer ${accessToken}` },
                },
            );

            if (!response.ok) {
                const data = await response.json().catch(() => null);
                const detail = typeof data?.detail === "string" ? data.detail : null;

                setError(
                    response.status === 401
                        ? "Please sign in again to download your tickets."
                        : detail ?? "Could not download your tickets.",
                );
                return;
            }

            const pdf = await response.blob();
            const url = URL.createObjectURL(pdf);
            const link = document.createElement("a");

            link.href = url;
            const filenameName = buyerName
                .normalize("NFC")
                .toLowerCase()
                .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
                .replace(/^-+|-+$/g, "");

            link.download = `eventpro-tickets-${filenameName || registrationId}.pdf`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch {
            setError("Could not reach EventPro. Try downloading again.");
        } finally {
            setDownloading(false);
        }
    }

    return (
        <div className="ticket-download">
            <button type="button" onClick={downloadTickets} disabled={downloading}>
                {downloading ? "Downloading…" : "Download tickets PDF"}
            </button>
            {error && <p role="alert">{error}</p>}
        </div>
    );
}