import os
import random
import time
import logging
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime
from typing import Dict, Optional

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

logger = logging.getLogger("kavachai.otp")

router = APIRouter(prefix="/api/v1/otp", tags=["OTP & Verification"])

# In-memory OTP storage with expiration (5 minutes = 300s)
# Structure: { "email_or_phone": { "otp": "123456", "expires_at": timestamp } }
_otp_store: Dict[str, Dict] = {}

class EmailOTPRequest(BaseModel):
    email: str

class VerifyOTPRequest(BaseModel):
    key: str  # email or mobile
    otp: str

class ComplainantOTPRequest(BaseModel):
    mobile_number: str
    complaint_id: Optional[str] = None


def _send_email_via_smtp(to_email: str, otp_code: str):
    """Sends 6-digit OTP code using Python smtplib (Gmail SMTP)."""
    smtp_host = os.environ.get("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.environ.get("SMTP_PORT", "587"))
    smtp_user = os.environ.get("SMTP_USER", "")
    smtp_pass = os.environ.get("SMTP_PASSWORD", "")

    if not smtp_user or not smtp_pass:
        # Development / Fallback mode: log OTP to server console
        logger.warning(f"[DEV OTP LOG] Email OTP for {to_email} is: {otp_code}")
        return True

    try:
        msg = MIMEMultipart()
        msg['From'] = f"KavachAI Verification <{smtp_user}>"
        msg['To'] = to_email
        msg['Subject'] = f"KavachAI — Your Verification OTP: {otp_code}"

        body_html = f"""
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #1e293b; max-width: 500px;">
            <h2 style="color: #1e40af; margin-bottom: 10px;">🛡️ KavachAI Police Portal</h2>
            <p>Your official verification OTP code is:</p>
            <div style="background: #f1f5f9; padding: 15px; border-radius: 8px; text-align: center; font-size: 28px; font-weight: bold; letter-spacing: 5px; color: #1e40af;">
                {otp_code}
            </div>
            <p style="font-size: 12px; color: #64748b; margin-top: 15px;">Valid for 5 minutes. Do not share this OTP with anyone.</p>
        </div>
        """
        msg.attach(MIMEText(body_html, 'html'))

        server = smtplib.SMTP(smtp_host, smtp_port)
        server.starttls()
        server.login(smtp_user, smtp_pass)
        server.send_message(msg)
        server.quit()
        logger.info(f"Successfully sent Email OTP to {to_email}")
        return True
    except Exception as e:
        logger.error(f"Failed to send Email OTP to {to_email}: {e}")
        logger.warning(f"[DEV FALLBACK OTP] OTP for {to_email} is: {otp_code}")
        return True


@router.post("/send-email-otp")
async def send_email_otp(payload: EmailOTPRequest):
    email = payload.email.strip().lower()
    if not email or "@" not in email:
        raise HTTPException(status_code=400, detail="Invalid email address format.")

    otp_code = f"{random.randint(100000, 999999)}"
    _otp_store[email] = {
        "otp": otp_code,
        "expires_at": time.time() + 300  # 5 minutes validity
    }

    _send_email_via_smtp(email, otp_code)

    return {
        "status": "success",
        "message": f"Verification OTP sent to {email}. Valid for 5 minutes.",
        "dev_hint": "Check server log if SMTP is not configured"
    }


@router.post("/verify-email-otp")
async def verify_email_otp(payload: VerifyOTPRequest):
    key = payload.key.strip().lower()
    user_otp = payload.otp.strip()

    record = _otp_store.get(key)
    if not record:
        raise HTTPException(status_code=400, detail="OTP expired or not found. Please request a new OTP.")

    if time.time() > record["expires_at"]:
        _otp_store.pop(key, None)
        raise HTTPException(status_code=400, detail="OTP expired. Please request a new OTP.")

    if record["otp"] != user_otp:
        raise HTTPException(status_code=400, detail="Invalid OTP code. Please try again.")

    _otp_store.pop(key, None)
    return {
        "status": "success",
        "message": "Email address verified successfully!"
    }


@router.post("/send-complainant-otp")
async def send_complainant_otp(payload: ComplainantOTPRequest):
    mobile = payload.mobile_number.strip()
    if not mobile or len(mobile) < 10:
        raise HTTPException(status_code=400, detail="Invalid mobile number.")

    otp_code = f"{random.randint(100000, 999999)}"
    _otp_store[mobile] = {
        "otp": otp_code,
        "expires_at": time.time() + 300
    }

    logger.info(f"📱 [COMPLAINANT MOBILE OTP] Mobile: {mobile} | OTP: {otp_code}")

    return {
        "status": "success",
        "message": f"Verification OTP sent to complainant mobile {mobile}.",
        "dev_otp": otp_code  # Returned for instant dev/testing convenience
    }


@router.post("/verify-complainant-otp")
async def verify_complainant_otp(payload: VerifyOTPRequest):
    mobile = payload.key.strip()
    user_otp = payload.otp.strip()

    record = _otp_store.get(mobile)
    if not record:
        raise HTTPException(status_code=400, detail="OTP expired or not found. Please request a new OTP.")

    if time.time() > record["expires_at"]:
        _otp_store.pop(mobile, None)
        raise HTTPException(status_code=400, detail="OTP expired. Please request a new OTP.")

    if record["otp"] != user_otp:
        raise HTTPException(status_code=400, detail="Invalid OTP code. Please try again.")

    _otp_store.pop(mobile, None)
    return {
        "status": "success",
        "message": "Complainant mobile number verified successfully!",
        "verification_stamp": {
            "verified": True,
            "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S IST"),
            "mobile": mobile
        }
    }
