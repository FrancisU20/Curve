import logging
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import Mock, patch

HANDLER_FOLDER = Path(__file__).parents[1] / "lib/alarm-notices/handler"
HANDLER_MODULES = ("alarm_notice", "alarm_notice_handler", "render_html", "render_text")
DESCRIPTION = "Falló un envío\nQué pasó: algo <raro>.\nQué hacer: revisa.\nUrgencia: crítica"
ENVIRONMENT = {
    "ALARM_PROJECT": "Facturación",
    "ALARM_STAGE": "Producción",
    "ALARM_SENDER": "Facturación <alerts@example.org>",
    "ALARM_RECIPIENT": "team@example.com",
    "ALARM_APP_URL": "https://example.org",
    "ALARM_LOGS_URL": "https://logs.example.org/$252Fsample",
    "ALARM_TOPIC": "sample-topic",
}


class DeliveryError(Exception):
    pass


def _event(configuration: dict[str, object]) -> dict[str, object]:
    return {
        "alarmData": {
            "alarmName": "sample-alarm",
            "state": {"value": "ALARM", "timestamp": "2026-12-22T02:30:00.490+0000"},
            "configuration": configuration,
        }
    }


class AlarmNoticeHandlerTest(TestCase):
    def setUp(self) -> None:
        self.email, self.topic = Mock(), Mock()
        clients = {"sesv2": self.email, "sns": self.topic}
        exceptions = SimpleNamespace(BotoCoreError=DeliveryError, ClientError=DeliveryError)
        modules = {
            "boto3": SimpleNamespace(client=clients.__getitem__),
            "botocore": SimpleNamespace(exceptions=exceptions),
            "botocore.exceptions": exceptions,
        }
        self.enterContext(patch.dict(sys.modules, modules))
        self.enterContext(patch.dict("os.environ", ENVIRONMENT))
        self.enterContext(patch.object(sys, "path", [str(HANDLER_FOLDER), *sys.path]))
        cached = {name: module for name, module in sys.modules.items() if name not in HANDLER_MODULES}
        self.enterContext(patch.dict(sys.modules, cached, clear=True))
        from alarm_notice_handler import handler

        self.handler = handler

    def test_handler_alarm_with_description_sends_the_designed_email(self) -> None:
        self.handler(_event({"description": DESCRIPTION}), None)

        content = self.email.send_email.call_args.kwargs["Content"]["Simple"]
        html = content["Body"]["Html"]["Data"]
        self.assertEqual(content["Subject"]["Data"], "Facturación: Falló un envío")
        self.assertIn("Algo &lt;raro&gt;.", html)
        self.assertIn("21/12/2026, 21:30 (hora de Ecuador)", html)
        self.assertIn('href="https://logs.example.org/$252Fsample"', html)
        self.topic.publish.assert_not_called()

    def test_handler_email_delivery_fails_publishes_the_plain_notice(self) -> None:
        self.email.send_email.side_effect = DeliveryError
        with self.assertLogs(level=logging.ERROR):
            self.handler(_event({"description": DESCRIPTION}), None)

        self.topic.publish.assert_called_once_with(
            TopicArn="sample-topic",
            Subject="Facturacion: Fallo un envio",
            Message="Falló un envío\n\nQué pasó: algo <raro>.\nCuándo: 21/12/2026, 21:30 (hora de Ecuador)\n"
            "Qué hacer: revisa.\nUrgencia: crítica\n\nAlarma: sample-alarm",
        )

    def test_handler_alarm_without_description_fails_so_the_original_is_delivered(self) -> None:
        with self.assertRaisesRegex(ValueError, "alarm event"):
            self.handler(_event({}), None)
