import smtplib
from email.message import EmailMessage

from fastapi import HTTPException, status

from app.config import settings

PLACEHOLDER_VALUES = {
    "",
    "your-gmail@gmail.com",
    "your-16-char-app-password",
    "noreply@eduflow.local",
}


def send_otp_email(recipient_email: str, full_name: str, otp_code: str) -> None:
    """Send a 6-digit OTP directly to the user's inbox via Gmail SMTP."""
    smtp_user = settings.smtp_user.strip()
    smtp_password = settings.smtp_password.replace(" ", "").strip()

    if (
        not settings.smtp_host
        or smtp_user in PLACEHOLDER_VALUES
        or smtp_password in PLACEHOLDER_VALUES
    ):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Gmail SMTP is not configured yet. Set SMTP_USER (your Gmail) and "
                "SMTP_PASSWORD (16-character Google App Password) in backend/.env."
            ),
        )

    from_email = (
        settings.smtp_from_email.strip()
        if settings.smtp_from_email.strip() not in PLACEHOLDER_VALUES
        else smtp_user
    )

    message = EmailMessage()
    message["Subject"] = "Your EduFlow Verification Code"
    message["From"] = f"EduFlow <{from_email}>"
    message["To"] = recipient_email
    message.set_content(
        f"Hi {full_name},\n\n"
        f"Your EduFlow verification code is: {otp_code}\n"
        f"This code expires in {settings.otp_expire_minutes} minutes.\n\n"
        "If you did not request this, you can safely ignore this email."
    )

    try:
        if settings.smtp_port == 465:
            with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=15) as server:
                server.login(smtp_user, smtp_password)
                server.send_message(message)
        else:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
                server.ehlo()
                server.starttls()
                server.ehlo()
                server.login(smtp_user, smtp_password)
                server.send_message(message)
    except smtplib.SMTPAuthenticationError:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=(
                "Gmail SMTP authentication failed. Make sure 2-Step Verification is on "
                "and SMTP_PASSWORD in backend/.env is a valid Google App Password."
            ),
        )
    except (smtplib.SMTPException, OSError) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to send OTP email via Gmail SMTP: {exc}",
        )
