import sys
from pathlib import Path
from unittest import TestCase
from unittest.mock import Mock, patch

HANDLER_FOLDER = Path(__file__).parents[1] / "lib/alarm-notices/handler"
DESCRIPTION = "Falló un envío\nQué pasó: algo.\nQué hacer: revisa.\nUrgencia: alta"
ENVIRONMENT = {"ALARM_PROJECT": "Facturación", "ALARM_TOPIC": "sample-topic"}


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
        self.boto3 = Mock()
        self.enterContext(patch.dict(sys.modules, {"boto3": self.boto3}))
        self.enterContext(patch.dict("os.environ", ENVIRONMENT))
        self.enterContext(patch.object(sys, "path", [str(HANDLER_FOLDER), *sys.path]))
        sys.modules.pop("alarm_notice_handler", None)
        from alarm_notice_handler import handler

        self.handler = handler

    def test_handler_alarm_with_description_publishes_a_readable_notice(self) -> None:
        self.handler(_event({"description": DESCRIPTION}), None)

        self.boto3.client.return_value.publish.assert_called_once_with(
            TopicArn="sample-topic",
            Subject="Facturacion: Fallo un envio",
            Message="Falló un envío\n\nQué pasó: algo.\nCuándo: 21/12/2026, 21:30 (hora de Ecuador)\n"
            "Qué hacer: revisa.\nUrgencia: alta\n\nAlarma: sample-alarm",
        )

    def test_handler_alarm_without_description_fails_so_the_original_is_delivered(self) -> None:
        with self.assertRaisesRegex(ValueError, "alarm event"):
            self.handler(_event({}), None)
