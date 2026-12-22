import logging
import os
from unicodedata import normalize

import boto3
from alarm_notice import AlarmNotice
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError
from link_console import link_alarm, link_logs
from render_html import render_html
from render_text import render_text

_SUBJECT_LIMIT = 99
_CLIENT = Config(connect_timeout=2, read_timeout=3, retries={"total_max_attempts": 1})


def _ascii(text: str) -> str:
    return normalize("NFKD", text).encode("ascii", "ignore").decode()


def _send_email(subject: str, html: str, text: str) -> None:
    boto3.client("sesv2", config=_CLIENT).send_email(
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
    region = os.environ["AWS_REGION"]
    context = {
        "system": os.environ["ALARM_SYSTEM"],
        "environment": os.environ["ALARM_ENVIRONMENT"],
        "alarm_url": link_alarm(region, notice.alarm),
        "logs_url": link_logs(region, notice.log_group, notice.moment),
    }
    subject = f"{context['system']}: {notice.title}"
    text = render_text(notice, context)
    try:
        _send_email(subject, render_html(notice, context), text)
    except (BotoCoreError, ClientError):
        logging.exception("Email delivery failed, publishing the plain notice")
        boto3.client("sns", config=_CLIENT).publish(
            TopicArn=os.environ["ALARM_TOPIC"], Subject=_ascii(subject)[:_SUBJECT_LIMIT], Message=text
        )
