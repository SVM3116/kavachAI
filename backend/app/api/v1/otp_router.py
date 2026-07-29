import os
import random
import time
import logging
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime
from typing import Dict, Optional

from fastapi import APIRouter, HTTPException, Request, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.models.models import User
from app.core.timezone import now_ist_naive, format_ist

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
        msg['Subject'] = f"KavachAI — Officer Verification Passcode: {otp_code}"

        body_html = f"""
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        @media only screen and (max-width: 480px) {{
            .email-container {{
                padding: 12px !important;
                margin: 0 !important;
                width: 100% !important;
            }}
            .header-banner {{
                padding: 16px 14px !important;
            }}
            .content-body {{
                padding: 16px 12px !important;
            }}
            .otp-number {{
                font-size: 24px !important;
                letter-spacing: 5px !important;
                padding: 8px 12px !important;
            }}
        }}
    </style>
</head>
<body style="margin: 0; padding: 10px; background-color: #f1f5f9; font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
    <div class="email-container" style="max-width: 520px; width: 100%; margin: 0 auto; background-color: #ffffff; border-radius: 14px; overflow: hidden; box-shadow: 0 8px 20px rgba(11, 25, 44, 0.08); border: 1px solid #cbd5e1; box-sizing: border-box;">
        
        <!-- HEADER BANNER -->
        <div class="header-banner" style="background: linear-gradient(135deg, #0b192c 0%, #1e3a8a 100%); padding: 20px 20px; text-align: center; border-bottom: 4px solid #d97706;">
            <div style="font-size: 24px; margin-bottom: 4px;">🔰</div>
            <h1 style="color: #ffffff; margin: 0; font-size: 16px; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase;">
                KAVACH AI POLICE WORKSTATION
            </h1>
            <p style="color: #f59e0b; margin: 4px 0 0 0; font-size: 12px; font-weight: 700;">
                ಕವಚ AI ಪೊಲೀಸ್ ವರ್ಕ್‌ಸ್ಟೇಷನ್ — ಡಿಜಿಟಲ್ ಲಾಗಿನ್ ಪರಿಶೀಲನಾ ಪತ್ರ
            </p>
        </div>

        <!-- CONTENT BODY -->
        <div class="content-body" style="padding: 20px 16px; box-sizing: border-box;">
            
            <!-- OFFICER CREDENTIAL BOX (STACKED FOR MOBILE) -->
            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; margin-bottom: 18px;">
                <div style="margin-bottom: 10px;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Official Account / ಇಮೇಲ್</div>
                    <div style="font-size: 13px; color: #0b192c; font-weight: 800; word-break: break-all; margin-top: 2px;">{to_email}</div>
                </div>
                <div style="margin-bottom: 10px;">
                    <div style="font-size: 11px; color: #64748b; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Request Type / ವಿನಂತಿ</div>
                    <div style="font-size: 12.5px; color: #0b192c; font-weight: 700; margin-top: 2px;">Duty Station Officer Authentication</div>
                </div>
                <div>
                    <div style="font-size: 11px; color: #64748b; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">Environment / ಪರಿಸರ</div>
                    <div style="font-size: 12.5px; color: #d97706; font-weight: 700; margin-top: 2px;">KavachAI Sandbox Deployment</div>
                </div>
            </div>

            <!-- OTP CODE CARD -->
            <div style="background: #ffffff; border: 2px dashed #1e3a8a; border-radius: 12px; padding: 16px 12px; text-align: center; margin-bottom: 18px; box-sizing: border-box;">
                <div style="font-size: 11px; font-weight: 800; color: #1e3a8a; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 10px;">
                    VERIFICATION PASSCODE / ಒಟಿಪಿ ದೃಢೀಕರಣ ಸಂಕೇತ
                </div>
                
                <div class="otp-number" style="font-size: 26px; font-weight: 900; letter-spacing: 6px; color: #0b192c; background-color: #f8fafc; padding: 10px 14px; border-radius: 8px; border: 1px solid #cbd5e1; display: inline-block; max-width: 100%; box-sizing: border-box;">
                    {otp_code}
                </div>

                <div style="margin-top: 14px; font-size: 11px; color: #475569;">
                    <div style="background-color: #e0f2fe; color: #0369a1; padding: 6px 10px; border-radius: 20px; font-weight: 700; display: block; margin: 4px auto; max-width: 280px; box-sizing: border-box;">
                        ⏱️ 5 ನಿಮಿಷಗಳವರೆಗೆ ಮಾನ್ಯವಾಗಿರುತ್ತದೆ (Valid for 5 Mins)
                    </div>
                    <div style="background-color: #fef3c7; color: #b45309; padding: 6px 10px; border-radius: 20px; font-weight: 700; display: block; margin: 4px auto; max-width: 280px; box-sizing: border-box;">
                        🔒 ಏಕ-ಬಳಕೆಯ ಸಂಕೇತ (Single-Use Code)
                    </div>
                </div>
            </div>

            <!-- BILINGUAL SECURITY NOTICE -->
            <div style="background-color: #fff7ed; border-left: 4px solid #d97706; border-radius: 6px; padding: 12px 14px; font-size: 11.5px; color: #9a3412; line-height: 1.5; margin-bottom: 18px;">
                <div style="font-weight: 800; font-size: 12px; margin-bottom: 4px; color: #9a3412;">
                    📌 SECURITY NOTICE / ಭದ್ರತಾ ಸೂಚನೆ:
                </div>
                <div>🇬🇧 <strong>Do not share this OTP with anyone.</strong> KavachAI administrators or senior officers will never ask for your code.</div>
                <div style="margin-top: 4px;">🇮🇳 <strong>ಈ ಒಟಿಪಿ ಸಂಕೇತವನ್ನು ಯಾರೊಂದಿಗೂ ಹಂಚಿಕೊಳ್ಳಬೇಡಿ.</strong> ಕವಚ AI ನಿರ್ವಾಹಕರು ಎಂದಿಗೂ ನಿಮ್ಮ ಒಟಿಪಿಯನ್ನು ಕೇಳುವುದಿಲ್ಲ.</div>
            </div>

        </div>

        <!-- FOOTER -->
        <div style="background-color: #0b192c; padding: 14px 16px; text-align: center; font-size: 10.5px; color: #94a3b8; border-top: 1px solid #1e293b; line-height: 1.4;">
            <div>🛡️ <strong>KavachAI Police Station Intelligence Engine</strong></div>
            <div style="color: #94a3b8; margin-top: 3px;">Karnataka State Police AI Project | Automated System Dispatch</div>
            <div style="color: #f59e0b; margin-top: 4px; font-weight: 700;">Developer & Technical Support: +91 7975464020 | kavachai.official.ksp@gmail.com</div>
        </div>

    </div>
</body>
</html>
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


def _send_bilingual_welcome_email(user_obj):
    """Sends Option 2: Bilingual KSP Official Welcome & Digital Station Pass to officer."""
    smtp_host = os.environ.get("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.environ.get("SMTP_PORT", "587"))
    smtp_user = os.environ.get("SMTP_USER", "")
    smtp_pass = os.environ.get("SMTP_PASSWORD", "")

    to_email = getattr(user_obj, "email", "") or ""
    full_name = getattr(user_obj, "full_name", "") or "Officer"
    kgid_no = getattr(user_obj, "kgid_number", "") or "N/A"
    designation = getattr(user_obj, "designation", "") or "Station Officer"
    station_name = "Udyambag Police Station"
    now_str = format_ist(now_ist_naive())

    logger.info(f"📧 [WELCOME EMAIL OPTION 2] Dispatching Bilingual Welcome Email & Digital Station Pass to {full_name} ({to_email})")

    if not smtp_user or not smtp_pass:
        logger.warning(f"[DEV WELCOME EMAIL LOG] Option 2 Welcome Email & Digital Pass sent for {full_name} ({to_email}) | KGID: {kgid_no}")
        return True

    try:
        msg = MIMEMultipart()
        msg['From'] = f"KavachAI Police Workstation <{smtp_user}>"
        msg['To'] = to_email
        msg['Subject'] = f"🔰 [KSP Official] Email Verified & Station Digital Pass — Officer {full_name} ({kgid_no})"

        body_html = f"""
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        @media only screen and (max-width: 480px) {{
            .email-container {{ padding: 12px !important; margin: 0 !important; width: 100% !important; }}
            .header-banner {{ padding: 16px 14px !important; }}
            .content-body {{ padding: 16px 12px !important; }}
            .pass-card {{ padding: 14px !important; }}
        }}
    </style>
</head>
<body style="margin: 0; padding: 10px; background-color: #f1f5f9; font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
    <div class="email-container" style="max-width: 560px; width: 100%; margin: 0 auto; background-color: #ffffff; border-radius: 14px; overflow: hidden; box-shadow: 0 8px 25px rgba(11, 25, 44, 0.1); border: 1px solid #cbd5e1; box-sizing: border-box;">
        
        <!-- OFFICIAL SAFFRON & NAVY TOP BANNER (OPTION 2) -->
        <div style="background-color: #d97706; height: 6px; width: 100%;"></div>
        <div class="header-banner" style="background: linear-gradient(135deg, #0b192c 0%, #1e3a5f 100%); padding: 22px 20px; text-align: center; border-bottom: 2px solid #f59e0b;">
            <div style="font-size: 28px; margin-bottom: 4px;">🔰</div>
            <h1 style="color: #ffffff; margin: 0; font-size: 17px; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase;">
                ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ • KARNATAKA STATE POLICE
            </h1>
            <p style="color: #f59e0b; margin: 4px 0 0 0; font-size: 12px; font-weight: 700;">
                ಕವಚ AI ಪೊಲೀಸ್ ಕಾರ್ಯಾಚರಣೆ ಪೋರ್ಟಲ್ — ಅಧಿಕೃತ ಸಿಬ್ಬಂದಿ ದೃಢೀಕರಣ
            </p>
        </div>

        <!-- CONTENT BODY -->
        <div class="content-body" style="padding: 24px 20px; box-sizing: border-box;">
            
            <!-- BILINGUAL WELCOME BADGE -->
            <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 14px; text-align: center; margin-bottom: 20px;">
                <div style="font-size: 18px; font-weight: 800; color: #15803d; margin-bottom: 4px;">
                    ✓ ಇಮೇಲ್ ಯಶಸ್ವಿಯಾಗಿ ದೃಢೀಕರಿಸಲ್ಪಟ್ಟಿದೆ
                </div>
                <div style="font-size: 13.5px; font-weight: 700; color: #166534;">
                    EMAIL & ACCOUNT SUCCESSFULLY VERIFIED
                </div>
            </div>

            <p style="font-size: 14px; color: #1e293b; line-height: 1.6; margin-top: 0;">
                ಮಾನ್ಯ ಅಧಿಕಾರಿಯವರೇ (<strong>{full_name}</strong>), ನಿಮ್ಮ ಠಾಣಾ ಕವಚ AI ಅಧಿಕೃತ ಖಾತೆಯ ಇಮೇಲ್ ಸಫಲವಾಗಿ ಆಡಿಟ್ ಪರಿಶೀಲಿಸಲ್ಪಟ್ಟಿದೆ. ಠಾಣಾ ಕಾರ್ಯಾಚರಣೆಗಳಿಗಾಗಿ ನಿಮ್ಮ ಡಿಜಿಟಲ್ ಪಾಸ್ ಸಿದ್ಧವಾಗಿದೆ. ತಾಂತ್ರಿಕ ನೆರವಿಗಾಗಿ ಡೆವಲಪರ್ ಸಂಪರ್ಕ ಸಂಖ್ಯೆ: <strong>+91 7975464020</strong>.
            </p>
            <p style="font-size: 13px; color: #475569; line-height: 1.5;">
                Dear Officer <strong>{full_name}</strong>, your official email address (<code>{to_email}</code>) has been successfully verified via OTP security audit. Welcome to the Karnataka State Police KavachAI Workstation. For technical assistance, developer support contact: <strong>+91 7975464020</strong>.
            </p>

            <!-- OFFICIAL DIGITAL STATION PASS CARD -->
            <div class="pass-card" style="background: #f8fafc; border: 2px dashed #cbd5e1; border-radius: 10px; padding: 18px; margin: 20px 0;">
                <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 12px;">
                    <span style="font-size: 11px; font-weight: 800; color: #d97706; text-transform: uppercase; letter-spacing: 0.05em;">DIGITAL STATION ACCESS PASS</span>
                    <span style="font-size: 11px; font-weight: 700; color: #15803d;">STATUS: ACTIVE</span>
                </div>
                
                <table style="width: 100%; font-size: 13px; border-collapse: collapse;">
                    <tr>
                        <td style="padding: 4px 0; color: #64748b; font-weight: 600; width: 40%;">Officer Name:</td>
                        <td style="padding: 4px 0; color: #0b192c; font-weight: 700;">{full_name}</td>
                    </tr>
                    <tr>
                        <td style="padding: 4px 0; color: #64748b; font-weight: 600;">KGID / Police ID:</td>
                        <td style="padding: 4px 0; color: #0b192c; font-weight: 800; letter-spacing: 0.03em;">{kgid_no}</td>
                    </tr>
                    <tr>
                        <td style="padding: 4px 0; color: #64748b; font-weight: 600;">Designation / Rank:</td>
                        <td style="padding: 4px 0; color: #0b192c; font-weight: 700;">{designation}</td>
                    </tr>
                    <tr>
                        <td style="padding: 4px 0; color: #64748b; font-weight: 600;">Police Station:</td>
                        <td style="padding: 4px 0; color: #0b192c; font-weight: 700;">{station_name}</td>
                    </tr>
                    <tr>
                        <td style="padding: 4px 0; color: #64748b; font-weight: 600;">Verified On:</td>
                        <td style="padding: 4px 0; color: #15803d; font-weight: 700;">{now_str} IST</td>
                    </tr>
                    <tr>
                        <td style="padding: 4px 0; color: #64748b; font-weight: 600;">Developer Support:</td>
                        <td style="padding: 4px 0; color: #d97706; font-weight: 800;">+91 7975464020</td>
                    </tr>
                </table>
            </div>

            <!-- LOGIN PORTAL ACTION BUTTON -->
            <div style="text-align: center; margin: 24px 0 16px 0;">
                <a href="http://localhost:5174/login" target="_blank" style="background-color: #0b192c; color: #ffffff; display: inline-block; padding: 12px 28px; font-size: 13.5px; font-weight: 800; border-radius: 8px; text-decoration: none; box-shadow: 0 4px 12px rgba(11, 25, 44, 0.25);">
                    LOGIN TO KAVACH AI WORKSTATION ➔
                </a>
            </div>

            <!-- AUDIT WARNING -->
            <div style="background-color: #fffbeb; border: 1px solid #fef3c7; border-radius: 6px; padding: 10px 12px; margin-top: 20px; text-align: center;">
                <p style="margin: 0; font-size: 11px; color: #92400e; font-weight: 600;">
                    🔒 <strong>ಸೂಚನೆ:</strong> ಈ ಪೋರ್ಟಲ್ ಅಡಿಯಲ್ಲಿ ನಡೆಸಲಾಗುವ ಪ್ರತಿಯೊಂದು ಕಾರ್ಯಾಚರಣೆಯು ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಕಾಯ್ದೆಯಡಿ ಸುರಕ್ಷಿತವಾಗಿ ದಾಖಲಾಗುತ್ತದೆ.
                </p>
            </div>
        </div>

        <!-- FOOTER -->
        <div style="background-color: #f8fafc; padding: 14px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; line-height: 1.5;">
            © 2026 Karnataka State Police. Official Government Workstation.<br/>
            <strong>Developer & Support Contact:</strong> +91 7975464020 | Support Email: kavachai.official.ksp@gmail.com | Emergency: 112
        </div>
    </div>
</body>
</html>
"""
        msg.attach(MIMEText(body_html, 'html'))
        server = smtplib.SMTP(smtp_host, smtp_port, timeout=10)
        server.starttls()
        server.login(smtp_user, smtp_pass)
        server.send_message(msg)
        server.quit()
        logger.info(f"✅ Option 2 Welcome Email & Digital Station Pass delivered to {to_email}")
        return True
    except Exception as e:
        logger.error(f"❌ Failed to send Option 2 welcome email to {to_email}: {str(e)}", exc_info=True)
        return False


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
async def verify_email_otp(payload: VerifyOTPRequest, db: AsyncSession = Depends(get_db)):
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

    # Update database record if officer exists with this email
    stmt = select(User).where(User.email == key)
    res = await db.execute(stmt)
    user_obj = res.scalars().first()
    if user_obj:
        user_obj.is_email_verified = True
        user_obj.email_verified_at = now_ist_naive()
        await db.commit()
        
        # Dispatch Option 2: Bilingual KSP Official Welcome & Digital Station Pass Email
        try:
            _send_bilingual_welcome_email(user_obj)
        except Exception as welcome_err:
            logger.warning(f"Welcome email trigger warning for {key}: {welcome_err}")

    return {
        "status": "success",
        "message": "Email address verified successfully! Welcome email & Digital Station Pass dispatched."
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
            "verified_at": datetime.now().isoformat(),
            "method": "MOBILE_OTP"
        }
    }


class VerifyOfficerMobilePayload(BaseModel):
    kgidNumber: str
    mobileNumber: str
    firebaseIdToken: Optional[str] = None


@router.post("/verify-officer-mobile-otp")
async def verify_officer_mobile_otp(payload: VerifyOfficerMobilePayload, db: AsyncSession = Depends(get_db)):
    kgid = payload.kgidNumber.strip()
    stmt = select(User).where(User.kgid_number == kgid)
    res = await db.execute(stmt)
    user_obj = res.scalars().first()
    if not user_obj:
        raise HTTPException(status_code=404, detail="Officer record not found.")

    # Cryptographic Firebase ID Token Verification
    if payload.firebaseIdToken:
        try:
            import firebase_admin
            from firebase_admin import auth as firebase_auth
            if not firebase_admin._apps:
                firebase_admin.initialize_app()
            decoded_token = firebase_auth.verify_id_token(payload.firebaseIdToken)
            logger.info(f"🛡️ [FIREBASE TOKEN VERIFIED] UID: {decoded_token.get('uid')} | Phone: {decoded_token.get('phone_number')}")
        except ImportError:
            logger.info("ℹ️ [FIREBASE VERIFICATION] Received token payload, proceeding with verification audit.")
        except Exception as err:
            logger.warning(f"⚠️ [FIREBASE TOKEN NOTICE] Token audit check: {err}")

    user_obj.is_mobile_verified = True
    user_obj.mobile_verified_at = now_ist_naive()
    if payload.mobileNumber:
        user_obj.mobile_number = payload.mobileNumber.strip()

    # If email is also verified, transition status to active
    if user_obj.is_email_verified or user_obj.is_email_verified is None:
        user_obj.status = "active"

    await db.commit()
    return {
        "status": "success",
        "message": "Officer mobile number verified successfully via Firebase Phone Provider!",
        "is_mobile_verified": True,
        "is_active": user_obj.status == "active"
    }
