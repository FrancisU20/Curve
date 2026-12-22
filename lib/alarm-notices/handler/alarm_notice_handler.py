import logging
import os
from unicodedata import normalize

import boto3
from alarm_notice import AlarmNotice
from botocore.exceptions import BotoCoreError, ClientError
from render_html import render_html
from render_text import render_text

_SUBJECT_LIMIT = 99
_CONTEXT_VARIABLES = {
    "project": "ALARM_PROJECT",
    "stage": "ALARM_STAGE",
    "app_url": "ALARM_APP_URL",
    "logs_url": "ALARM_LOGS_URL",
}


def _ascii(text: str) -> str:
    return normalize("NFKD", text).encode("ascii", "ignore").decode()


def _send_email(subject: str, html: str, text: str) -> None:
    boto3.client("sesv2").send_email(
        FromEmailAddress=os.environ["ALARM_SENDER"],
        Destination={"ToAddresses": [os.environ["ALARM_RECIPIENT"]]},
        Content={
            "Simple": {
                "Subject": {"Data": subject, "Charset": "UTF-8"},
                "Body": {
                    "Html": {"Data": html, "Charset": "UTF-8"},
                    "Text": {"Data": text, "Charset": "UTF-8"},
                },
            }
        },
    )


def handler(event: dict[str, object], _: object) -> None:
    notice = AlarmNotice.from_event(event)
    context = {name: os.environ[variable] for name, variable in _CONTEXT_VARIABLES.items()}
    subject = f"{context['project']}: {notice.title}"
    text = render_text(notice)
    try:
        _send_email(subject, render_html(notice, context), text)
    except (BotoCoreError, ClientError):
        logging.exception("Email delivery failed, publishing the plain notice")
        boto3.client("sns").publish(
            TopicArn=os.environ["ALARM_TOPIC"], Subject=_ascii(subject)[:_SUBJECT_LIMIT], Message=text
        )
