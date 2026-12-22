from alarm_notice import AlarmNotice


def render_text(notice: AlarmNotice) -> str:
    return "\n".join(
        (
            notice.title,
            "",
            f"Qué pasó: {notice.happened}",
            f"Cuándo: {notice.moment}",
            f"Qué hacer: {notice.action}",
            f"Urgencia: {notice.urgency}",
            "",
            f"Alarma: {notice.alarm}",
        )
    )
