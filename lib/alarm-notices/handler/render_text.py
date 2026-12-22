from collections.abc import Mapping

from alarm_notice import AlarmNotice


def render_text(notice: AlarmNotice, context: Mapping[str, str]) -> str:
    return "\n".join(
        (
            notice.title,
            f"{context['system']}, {context['environment']}",
            "",
            f"Qué pasó: {notice.happened}",
            f"Cuándo: {notice.local_time}, hora de Ecuador",
            f"Qué hacer: {notice.action}",
            f"Urgencia: {notice.urgency}",
            "",
            f"Revisar en AWS: {context['alarm_url']}",
            f"Alarma: {notice.alarm}",
        )
    )
