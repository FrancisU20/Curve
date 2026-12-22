import logging
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import Mock, patch

HANDLER_FOLDER = Path(__file__).parents[1] / "lib/alarm-notices/handler"
HANDLER_MODULES = ("alarm_notice", "alarm_notice_handler", "link_console", "render_html", "render_text")
DESCRIPTION = "Falló un envío\nQué pasó: algo <raro>.\nQué hacer: revisa.\nUrgencia: crítica\nRegistros: /aws/lambda/sample"
ENVIRONMENT = {
    "ALARM_SYSTEM": "Facturación",
    "ALARM_ENVIRONMENT": "Producción",
    "ALARM_SENDER": "Facturación <alerts@example.org>",
    "ALARM_RECIPIENT": "team@example.com",
    "AWS_REGION": "us-east-2",
    "ALARM_TOPIC": "sample-topic",
}
CONSOLE = "https://us-east-2.console.aws.amazon.com/cloudwatch/home?region=us-east-2"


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
            "boto3": SimpleNamespace(client=lambda name, config: clients[name]),
            "botocore": SimpleNamespace(exceptions=exceptions),
            "botocore.config": SimpleNamespace(Config=Mock()),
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
        self.assertIn("21/12/2026, 21:30, hora de Ecuador", html)
        self.assertIn("Urgencia crítica. Atiéndelo ahora.", html)
        self.assertIn(f'href="{CONSOLE}#alarmsV2:alarm/sample-alarm"', html)
        self.assertIn("start~&#x27;2026-12-22T01*3a30*3a00.000Z", html)
        self.assertIn("source~(~&#x27;*2faws*2flambda*2fsample))", html)
        self.topic.publish.assert_not_called()

    def test_handler_email_delivery_fails_publishes_the_plain_notice(self) -> None:
        self.email.send_email.side_effect = DeliveryError
        with self.assertLogs(level=logging.ERROR):
            self.handler(_event({"description": DESCRIPTION}), None)

        self.topic.publish.assert_called_once_with(
            TopicArn="sample-topic",
            Subject="Facturacion: Fallo un envio",
            Message="Falló un envío\nFacturación, Producción\n\nQué pasó: algo <raro>.\n"
            "Cuándo: 21/12/2026, 21:30, hora de Ecuador\nQué hacer: revisa.\nUrgencia: crítica\n\n"
            f"Revisar en AWS: {CONSOLE}#alarmsV2:alarm/sample-alarm\nAlarma: sample-alarm",
        )

    def test_handler_alarm_without_description_fails_so_the_original_is_delivered(self) -> None:
        with self.assertRaisesRegex(ValueError, "alarm event"):
            self.handler(_event({}), None)
