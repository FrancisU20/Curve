import json
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import Mock, patch

PROCESSOR_FOLDER = Path(__file__).parents[1] / "expiration-processor"
SECRET = {
    "DB_HOST": "sample",
    "DB_NAME": "sample",
    "DB_USER": "sample",
    "DB_PASSWORD": "sample",
    "DB_PORT": "5432",
}


class ExpirationProcessorTest(TestCase):
    def test_lambda_handler_database_fails_reports_the_failure(self) -> None:
        connection = Mock()
        connection.run.side_effect = ConnectionError("database unavailable")
        native = SimpleNamespace(Connection=Mock(return_value=connection))
        modules = {"pg8000": SimpleNamespace(native=native), "pg8000.native": native}
        self.enterContext(patch.dict(sys.modules, modules))
        self.enterContext(patch.object(sys, "path", [str(PROCESSOR_FOLDER), *sys.path]))
        self.enterContext(patch.dict("os.environ", {"EXPIRATION_SECRET": json.dumps(SECRET)}))
        from lambda_function import lambda_handler

        with self.assertRaisesRegex(ConnectionError, "database unavailable"):
            lambda_handler({}, None)

        connection.close.assert_called_once_with()
