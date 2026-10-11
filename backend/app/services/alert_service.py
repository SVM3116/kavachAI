"""
alert_service.py — Automated Email Alert Service for KavachAI
Sends real-time emergency alert emails to the developer when critical subsystem
failures occur (e.g., Cloud SQL disconnect, Vertex AI Gemini quota exhaustion, RAM > 85%).
Equipped with a 15-minute anti-spam cooldown per alert key to protect developer inboxes.
"""
import os
import time
import logging
import smtplib
import ssl
import asyncio
import datetime
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Dict, Any, Optional

from app.core.config import settings

logger = logging.getLogger("kavachai.alert_service")

# Cooldown tracking: alert_key -> unix_timestamp
_ALERT_COOLDOWNS: Dict[str, float] = {}
COOLDOWN_SECONDS = 900  # 15 minutes


def _format_ist_time() -> str:
    now_ist = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5, minutes=30)))
    return now_ist.strftime("%d %b %Y, %I:%M:%S %p IST")


def _build_html_email(
    subject: str,
    subsystem: str,
    severity: str,
    message: str,
    details: Optional[Dict[str, Any]] = None
) -> str:
    """Builds a high-impact, professional emergency notification template."""
    badge_bg = "#dc2626" if severity == "CRITICAL" else ("#f59e0b" if severity == "WARNING" else "#2563eb")
    badge_text = severity.upper()
    time_str = _format_ist_time()

    details_rows = ""
    if details:
        for k, v in details.items():
            formatted_k = k.replace("_", " ").title()
            details_rows += f"""
            <tr>
                <td style="padding: 8px 12px; border-bottom: 1px solid #334155; color: #94a3b8; font-size: 13px; font-weight: 600; width: 35%;">{formatted_k}</td>
                <td style="padding: 8px 12px; border-bottom: 1px solid #334155; color: #f1f5f9; font-size: 13px; font-family: monospace;">{v}</td>
            </tr>
            """

    return f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>{subject}</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #0b1329; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #0b1329; padding: 32px 16px;">
        <tr>
          <td align="center">
            <table width="600" cellpadding="0" cellspacing="0" style="background-color: #0f172a; border-radius: 12px; border: 1px solid #1e293b; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.5);">
              
              <!-- Header Banner -->
              <tr>
                <td style="background: linear-gradient(135deg, #0b192c 0%, #1e293b 100%); padding: 24px 28px; border-bottom: 2px solid #3b82f6;">
                  <table width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                      <td>
                        <span style="display: inline-block; padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.5px; background-color: {badge_bg}; color: #ffffff;">
                          {badge_text} ALERT
                        </span>
                        <h1 style="margin: 12px 0 4px 0; color: #ffffff; font-size: 20px; font-weight: 700; letter-spacing: -0.3px;">
                          KavachAI Cloud System Alert
                        </h1>
                        <p style="margin: 0; color: #94a3b8; font-size: 13px;">
                          Karnataka State Police • Developer Automated Monitoring
                        </p>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>

              <!-- Alert Body -->
              <tr>
                <td style="padding: 28px;">
                  <div style="background-color: rgba(220, 38, 38, 0.08); border-left: 4px solid {badge_bg}; padding: 14px 16px; border-radius: 4px; margin-bottom: 20px;">
                    <p style="margin: 0; color: #f87171; font-size: 14px; font-weight: 600;">
                      Subsystem Impacted: <span style="color: #ffffff;">{subsystem}</span>
                    </p>
                    <p style="margin: 6px 0 0 0; color: #e2e8f0; font-size: 13px; line-height: 1.5;">
                      {message}
                    </p>
                  </div>

                  <!-- Details Table -->
                  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #1e293b; border-radius: 8px; border-collapse: collapse; margin-bottom: 24px;">
                    <tr>
                      <td style="padding: 8px 12px; border-bottom: 1px solid #334155; color: #94a3b8; font-size: 13px; font-weight: 600; width: 35%;">Detected At (IST)</td>
                      <td style="padding: 8px 12px; border-bottom: 1px solid #334155; color: #f1f5f9; font-size: 13px; font-family: monospace;">{time_str}</td>
                    </tr>
                    <tr>
                      <td style="padding: 8px 12px; border-bottom: 1px solid #334155; color: #94a3b8; font-size: 13px; font-weight: 600;">Environment</td>
                      <td style="padding: 8px 12px; border-bottom: 1px solid #334155; color: #38bdf8; font-size: 13px; font-weight: 600;">{settings.ENVIRONMENT.upper()}</td>
                    </tr>
                    {details_rows}
                  </table>

                  <p style="margin: 0 0 16px 0; color: #94a3b8; font-size: 12px; line-height: 1.6;">
                    ℹ️ <strong style="color: #cbd5e1;">Anti-Spam Cooldown Active:</strong> Duplicate alerts for this subsystem are suppressed for 15 minutes. To inspect live logs, system vitals, or execute real-time diagnostics, open the KavachAI Developer Monitoring Panel.
                  </p>

                  <div style="text-align: center; margin-top: 24px;">
                    <a href="http://localhost:5173/developer/monitoring" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 600; padding: 10px 24px; border-radius: 6px; box-shadow: 0 4px 6px -1px rgba(37, 99, 235, 0.3);">
                      Open Developer Monitoring Panel
                    </a>
                  </div>
                </td>
              </tr>

              <!-- Footer -->
              <tr>
                <td style="background-color: #090d16; padding: 16px 28px; border-top: 1px solid #1e293b; text-align: center;">
                  <p style="margin: 0; color: #64748b; font-size: 11px;">
                    Confidential • Internal KSP Developer Notification System • Sent to {settings.ALERT_RECIPIENT_EMAIL}
                  </p>
                </td>
              </tr>

            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
    """


def _send_email_sync(
    subject: str,
    subsystem: str,
    severity: str,
    message: str,
    details: Optional[Dict[str, Any]] = None,
    recipient: Optional[str] = None
) -> Dict[str, Any]:
    """Synchronous worker that connects to Gmail SMTP and transmits the message."""
    recipient_email = recipient or settings.ALERT_RECIPIENT_EMAIL
    smtp_user = settings.SMTP_USER
    smtp_pw = (settings.SMTP_PASSWORD or "").replace(" ", "").strip()
    smtp_host = settings.SMTP_HOST or "smtp.gmail.com"
    smtp_port = settings.SMTP_PORT or 587

    if not smtp_user or not smtp_pw or not recipient_email:
        logger.warning("SMTP configuration incomplete; skipping alert email transmission.")
        return {
            "success": False,
            "error": "SMTP credentials or recipient email not configured in .env"
        }

    msg = MIMEMultipart("alternative")
    msg["Subject"] = f"[{severity.upper()}] KavachAI Alert: {subsystem} — {subject}"
    msg["From"] = f"KavachAI Health Monitor <{smtp_user}>"
    msg["To"] = recipient_email

    # Plaintext fallback
    plain_text = f"KavachAI System Alert\nSeverity: {severity}\nSubsystem: {subsystem}\nTime: {_format_ist_time()}\n\n{message}\n"
    msg.attach(MIMEText(plain_text, "plain"))

    # HTML Body
    html_content = _build_html_email(subject, subsystem, severity, message, details)
    msg.attach(MIMEText(html_content, "html"))

    try:
        ssl_ctx = ssl.create_default_context()
        server = None

        def _connect_and_auth(host: str, port: int, use_ssl: bool):
            if use_ssl or port == 465:
                # Direct SSL (preferred on GCP Cloud Run to prevent STARTTLS disconnects)
                s = smtplib.SMTP_SSL(host, 465, context=ssl_ctx, timeout=15)
            else:
                s = smtplib.SMTP(host, port, timeout=15)
                s.ehlo()
                s.starttls(context=ssl_ctx)
                s.ehlo()
            s.login(smtp_user, smtp_pw)
            return s

        try:
            # Connect via configured port / protocol
            use_ssl_direct = (smtp_port == 465)
            server = _connect_and_auth(smtp_host, smtp_port, use_ssl_direct)
        except (smtplib.SMTPServerDisconnected, smtplib.SMTPConnectError, ConnectionResetError, OSError) as first_err:
            logger.warning(
                "SMTP connection on port %s dropped on Cloud Run (%s); automatically failing over to Gmail Port 465 SSL...",
                smtp_port, str(first_err)
            )
            # Automatic failover to Port 465 direct SSL
            server = _connect_and_auth(smtp_host, 465, use_ssl=True)

        server.sendmail(smtp_user, [recipient_email], msg.as_string())
        server.quit()
        logger.info("Alert email transmitted successfully to %s", recipient_email)
        return {
            "success": True,
            "recipient": recipient_email,
            "timestamp": _format_ist_time()
        }
    except Exception as e:
        logger.error("Failed to send alert email via SMTP: %s", str(e), exc_info=True)
        return {
            "success": False,
            "error": str(e)
        }


async def send_alert_email(
    subject: str,
    subsystem: str,
    severity: str,
    message: str,
    details: Optional[Dict[str, Any]] = None,
    force: bool = False
) -> Dict[str, Any]:
    """
    Sends an alert email with 15-minute cooldown enforcement per alert key.
    Uses asyncio.to_thread to prevent blocking the async FastAPI event loop.
    """
    alert_key = f"{subsystem}:{severity}:{subject}"
    now = time.time()

    if not force:
        last_sent = _ALERT_COOLDOWNS.get(alert_key, 0)
        if now - last_sent < COOLDOWN_SECONDS:
            remaining = int(COOLDOWN_SECONDS - (now - last_sent))
            logger.debug("Alert '%s' suppressed by cooldown (remaining: %ds)", alert_key, remaining)
            return {
                "success": True,
                "suppressed": True,
                "remaining_cooldown_seconds": remaining
            }

    result = await asyncio.to_thread(
        _send_email_sync,
        subject=subject,
        subsystem=subsystem,
        severity=severity,
        message=message,
        details=details
    )

    if result.get("success"):
        _ALERT_COOLDOWNS[alert_key] = now

    return result


async def send_test_alert(recipient: Optional[str] = None) -> Dict[str, Any]:
    """Triggers an immediate test alert to verify end-to-end email connectivity."""
    details = {
        "diagnostic_mode": "Manual Developer Test Trigger",
        "sender_mailbox": settings.SMTP_USER,
        "recipient_mailbox": recipient or settings.ALERT_RECIPIENT_EMAIL,
        "smtp_server": f"{settings.SMTP_HOST}:{settings.SMTP_PORT}",
        "security_protocol": "STARTTLS (Port 587)",
    }

    return await asyncio.to_thread(
        _send_email_sync,
        subject="Connectivity Verification Test",
        subsystem="Email Notification Engine",
        severity="TEST",
        message="This is a test notification triggered from the KavachAI Developer Cloud Monitoring Panel. Your SMTP configuration is operational and alerts are functioning as expected.",
        details=details,
        recipient=recipient
    )


def get_cooldown_status() -> Dict[str, Any]:
    """Returns the active cooldowns and their remaining durations."""
    now = time.time()
    active_cooldowns = {}
    for key, timestamp in list(_ALERT_COOLDOWNS.items()):
        elapsed = now - timestamp
        if elapsed < COOLDOWN_SECONDS:
            active_cooldowns[key] = int(COOLDOWN_SECONDS - elapsed)
        else:
            _ALERT_COOLDOWNS.pop(key, None)
    return {
        "cooldown_duration_minutes": COOLDOWN_SECONDS // 60,
        "active_cooldowns": active_cooldowns,
        "recipient_email": settings.ALERT_RECIPIENT_EMAIL,
        "sender_email": settings.SMTP_USER
    }
