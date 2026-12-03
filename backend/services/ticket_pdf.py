from io import BytesIO

import qrcode
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from models.events_model import Event
from models.ticket_model import Ticket


def build_ticket_pdf(event: Event, tickets: list[Ticket]):
    output = BytesIO()
    pdf = canvas.Canvas(output, pagesize=A4)
    width, height = A4

    for page_number, ticket in enumerate(tickets, start=1):
        pdf.setFont("Helvetica", 13)
        pdf.drawCentredString(width / 2, height - 132, event.title)
        pdf.drawCentredString(width / 2, height - 156, event.venue_name)
        pdf.drawCentredString(width / 2, height - 180, event.city)
        pdf.drawCentredString(
            width / 2, height - 220, f"Ticket {page_number} of {len(tickets)}"
        )

        qr_image = qrcode.make(ticket.qr_token).get_image().convert("RGB")
        pdf.drawImage(
            ImageReader(qr_image),
            (width - 220) / 2,
            height - 485,
            width=220,
            height=220,
        )

        pdf.drawCentredString(width / 2, height - 525, f"Ticket ID: {ticket.id}")
        pdf.showPage()

    pdf.save()
    return output.getvalue()
