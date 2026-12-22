from collections.abc import Mapping
from html import escape
from pathlib import Path
from string import Template

from alarm_notice import AlarmNotice

_TEMPLATE = Template((Path(__file__).parent / "alarm_notice.html").read_text(encoding="utf-8"))
_CRITICAL = "crítica"
_CRITICAL_COLORS = {"badge_background": "#fde8e8", "badge_color": "#b42318"}
_DEFAULT_COLORS = {"badge_background": "#fef0c7", "badge_color": "#93370d"}


def _sentence(text: str) -> str:
    return text[:1].upper() + text[1:]


def render_html(notice: AlarmNotice, context: Mapping[str, str]) -> str:
    colors = _CRITICAL_COLORS if notice.urgency == _CRITICAL else _DEFAULT_COLORS
    values = {
        "title": notice.title,
        "happened": _sentence(notice.happened),
        "action": _sentence(notice.action),
        "urgency": notice.urgency,
        "moment": notice.moment,
        "alarm": notice.alarm,
        **context,
        **colors,
    }
    return _TEMPLATE.substitute({name: escape(value) for name, value in values.items()})
