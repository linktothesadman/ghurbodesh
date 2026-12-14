"""Sets up real email sending in api/.env, then sends a test email.

Run it with set-email.bat (Windows) or:  python scripts/set_email.py
It asks which service to use (Brevo, Gmail or Resend), the key or password and the sender address,
writes them to api/.env and clears the other services' settings so the chosen one is used.
Uses only the Python standard library, so it works before the app has ever been started.
"""
import getpass
import json
import re
import shutil
import smtplib
import ssl
import sys
import urllib.error
import urllib.request
from email.message import EmailMessage
from pathlib import Path

API = Path(__file__).resolve().parent.parent / "api"
ENV = API / ".env"
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def ask(question, default="", check=None, secret=False):
    while True:
        prompt = f"{question}{f' [{default}]' if default else ''}: "
        answer = (getpass.getpass(prompt) if secret else input(prompt)).strip() or default
        if answer and (check is None or check(answer)):
            return answer
        print("  That doesn't look right, try again.")


def write_env(values):
    """Sets each KEY=value in api/.env, replacing the line if it is there, adding it if not."""
    if not ENV.exists():
        shutil.copyfile(API / ".env.example", ENV)
    text = ENV.read_text()
    for key, value in values.items():
        line = f"{key}={value}"
        pattern = rf"^[ \t]*{key}[ \t]*=.*$"
        if re.search(pattern, text, re.M):
            text = re.sub(pattern, lambda _: line, text, count=1, flags=re.M)
        else:
            text = text.rstrip("\n") + "\n" + line + "\n"
    ENV.write_text(text)


def post_json(url, headers, data):
    request = urllib.request.Request(url, json.dumps(data).encode(), {**headers, "Content-Type": "application/json", "Accept": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=20):
            return None
    except urllib.error.HTTPError as err:
        detail = err.read().decode(errors="replace")
        try:
            detail = json.loads(detail).get("message", detail)
        except ValueError:
            pass
        return f"{err.code}: {detail}"
    except OSError as err:
        return f"could not reach the email service ({err})"


def send_test(service, settings, sender, to):
    subject, html = "GhurboDesh test email", "<p>Email sending works. Booking check-in codes will reach travellers.</p>"
    if service == "brevo":
        return post_json("https://api.brevo.com/v3/smtp/email", {"api-key": settings["BREVO_API_KEY"]},
                         {"sender": {"name": "GhurboDesh", "email": sender}, "to": [{"email": to}], "subject": subject, "htmlContent": html})
    if service == "resend":
        return post_json("https://api.resend.com/emails", {"Authorization": f"Bearer {settings['RESEND_API_KEY']}"},
                         {"from": f"GhurboDesh <{sender}>", "to": [to], "subject": subject, "html": html})
    message = EmailMessage()
    message["From"], message["To"], message["Subject"] = f"GhurboDesh <{sender}>", to, subject
    message.set_content("Email sending works. Booking check-in codes will reach travellers.")
    try:
        with smtplib.SMTP(settings["SMTP_HOST"], int(settings["SMTP_PORT"]), timeout=20) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            smtp.login(settings["SMTP_USER"], settings["SMTP_PASS"])
            smtp.send_message(message)
    except smtplib.SMTPAuthenticationError:
        return "Gmail did not accept the email address and app password"
    except (smtplib.SMTPException, OSError) as err:
        return str(err)
    return None


def main():
    print("Set up real email sending for GhurboDesh\n")
    print("  1. Brevo (an API key from brevo.com, starts with xkeysib-)")
    print("  2. Gmail (your Gmail address and a 16-letter app password)")
    print("  3. Resend (an API key from resend.com, starts with re_)")
    print("  4. Turn real email off (codes only go to the in-app inbox)\n")
    choice = ask("Choose 1, 2, 3 or 4", "1", lambda a: a in {"1", "2", "3", "4"})

    off = {"BREVO_API_KEY": "", "RESEND_API_KEY": "", "SMTP_HOST": "", "SMTP_USER": "", "SMTP_PASS": ""}
    if choice == "4":
        write_env(off)
        print("\nReal email is off. Restart the app (close it and run run-demo.bat again).")
        return

    print("\nThe key or password is hidden while you paste or type it (right-click pastes in the black window).")
    if choice == "1":
        service = "brevo"
        key = ask("Brevo API key", check=lambda a: a.startswith("xkeysib-"), secret=True)
        sender = ask("Sender email (the one verified in Brevo under Senders)", check=EMAIL.match)
        settings = {**off, "BREVO_API_KEY": key}
    elif choice == "2":
        service = "smtp"
        sender = ask("Your Gmail address", check=EMAIL.match)
        password = ask("Gmail app password (16 letters)", secret=True).replace(" ", "")
        settings = {**off, "SMTP_HOST": "smtp.gmail.com", "SMTP_PORT": "587", "SMTP_USER": sender, "SMTP_PASS": password}
    else:
        service = "resend"
        key = ask("Resend API key", check=lambda a: a.startswith("re_"), secret=True)
        sender = ask("Sender email (onboarding@resend.dev unless you verified a domain)", "onboarding@resend.dev", EMAIL.match)
        settings = {**off, "RESEND_API_KEY": key}

    settings["MAIL_FROM"] = f"GhurboDesh <{sender}>"
    write_env(settings)
    print(f"\nSaved in {ENV} (this file is never uploaded to GitHub).")

    to = ask("\nSend a test email to", sender if service != "resend" else "", EMAIL.match)
    print("Sending...")
    error = send_test(service, settings, sender, to)
    if error:
        print(f"\nThe test email was NOT sent: {error}")
        print("The settings are saved anyway. Fix the problem and run this again.")
        sys.exit(1)
    print(f"\nTest email sent to {to}. Check the inbox (and the spam folder).")
    print("Restart the app (close it and run run-demo.bat again) so it uses the new settings.")


if __name__ == "__main__":
    try:
        main()
    except (KeyboardInterrupt, EOFError):
        print("\nCancelled, nothing else changed.")
