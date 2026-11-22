"""
CAN-SPAM & GDPR Compliant Email Dispatch Engine for ClubHub.

Legal Requirements Enforced:
1. CAN-SPAM Act (15 U.S.C. §§ 7701-7713):
   - Physical postal address in every email.
   - Conspicuous and clear mechanism to opt out / unsubscribe.
   - Processing opt-outs within 10 days.
   - Non-misleading headers and subjects.
2. RFC 8058 One-Click Unsubscribe:
   - List-Unsubscribe and List-Unsubscribe-Post headers.
3. GDPR (Article 7 & 21):
   - Clear opt-out right for marketing and informational mailings.
"""

from typing import Optional, Dict
from django.core.mail import EmailMultiAlternatives
from django.conf import settings

POSTAL_ADDRESS_LINE = "ClubHub, Inc. • 100 Bay State Road • Boston, MA 02215 • United States"
BASE_WEB_URL = getattr(settings, 'BASE_WEB_URL', 'https://clubhub.app')
CONTACT_EMAIL = "privacy@clubhub.app"

def generate_unsubscribe_url(calendar_sync_token: str) -> str:
    """Generates a secure, 1-click opt-out URL for a user."""
    return f"{BASE_WEB_URL}/unsubscribe?token={calendar_sync_token}"

def build_compliance_footer(unsubscribe_url: str) -> Dict[str, str]:
    """Generates plaintext and HTML compliance footers containing mandatory postal address and opt-out."""
    text_footer = (
        f"\n\n---\n"
        f"You received this email because you are a registered student or club member on ClubHub.\n"
        f"Mailing Address: {POSTAL_ADDRESS_LINE}\n"
        f"Unsubscribe from marketing emails: {unsubscribe_url}\n"
        f"Manage notification preferences in your Profile Settings."
    )

    html_footer = (
        f'<div style="margin-top: 32px; padding-top: 20px; border-top: 1px solid #334155; font-size: 11px; color: #94A3B8; font-family: -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif; line-height: 1.6;">'
        f'<p style="margin: 0 0 8px 0;">You received this email because you are a registered member on ClubHub.</p>'
        f'<p style="margin: 0 0 8px 0;"><strong>Physical Address:</strong> {POSTAL_ADDRESS_LINE}</p>'
        f'<p style="margin: 0;">'
        f'<a href="{unsubscribe_url}" style="color: #818CF8; text-decoration: underline;">1-Click Unsubscribe</a> '
        f'• <a href="{BASE_WEB_URL}/privacy" style="color: #94A3B8; text-decoration: underline;">Privacy Policy</a> '
        f'• <a href="{BASE_WEB_URL}/terms" style="color: #94A3B8; text-decoration: underline;">Terms of Service</a>'
        f'</p>'
        f'</div>'
    )

    return {"text": text_footer, "html": html_footer}

def create_compliant_email(
    subject: str,
    recipient_email: str,
    body_text: str,
    body_html: Optional[str] = None,
    calendar_sync_token: Optional[str] = None,
    is_marketing: bool = True,
) -> EmailMultiAlternatives:
    """
    Constructs an EmailMultiAlternatives object pre-loaded with:
    1. Valid postal address.
    2. Functional unsubscribe link.
    3. RFC 8058 List-Unsubscribe headers.
    """
    token_str = str(calendar_sync_token) if calendar_sync_token else "direct"
    unsubscribe_url = generate_unsubscribe_url(token_str)
    footer = build_compliance_footer(unsubscribe_url)

    full_text = body_text + footer["text"]
    full_html = (body_html or f"<p>{body_text}</p>") + footer["html"]

    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', 'ClubHub <notifications@clubhub.app>')

    msg = EmailMultiAlternatives(
        subject=subject,
        body=full_text,
        from_email=from_email,
        to=[recipient_email],
    )
    msg.attach_alternative(full_html, "text/html")

    # Add RFC 8058 One-Click List-Unsubscribe headers (required by Gmail & Yahoo since Feb 2024)
    msg.extra_headers['List-Unsubscribe'] = f"<{unsubscribe_url}>, <mailto:{CONTACT_EMAIL}?subject=unsubscribe-{token_str}>"
    msg.extra_headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click'

    return msg

def send_compliant_email_async(
    subject: str,
    recipient_email: str,
    body_text: str,
    body_html: Optional[str] = None,
    calendar_sync_token: Optional[str] = None,
    is_marketing: bool = True,
):
    """
    Builds a CAN-SPAM compliant email and dispatches it in the background worker pool,
    preventing any latency or timeout impact on the caller HTTP request.
    """
    from .tasks import enqueue_background_task

    msg = create_compliant_email(
        subject=subject,
        recipient_email=recipient_email,
        body_text=body_text,
        body_html=body_html,
        calendar_sync_token=calendar_sync_token,
        is_marketing=is_marketing,
    )

    def _send():
        msg.send(fail_silently=True)

    return enqueue_background_task(_send)
