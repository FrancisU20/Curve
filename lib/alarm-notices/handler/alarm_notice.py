from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

_ECUADOR = timezone(timedelta(hours=-5))


@dataclass(frozen=True)
class AlarmNotice:
    title: str
    happened: str
    action: str
    urgency: str
    moment: str
    alarm: str

    @classmethod
    def from_event(cls, event: dict[str, object]) -> "AlarmNotice":
        match event:
            case {
                "alarmData": {
                    "alarmName": str(alarm),
                    "state": {"timestamp": str(timestamp)},
                    "configuration": {"description": str(description)},
                }
            }:
                title, *details = description.splitlines()
                happened, action, urgency = (detail.partition(": ")[2] for detail in details)
                moment = datetime.fromisoformat(timestamp).astimezone(_ECUADOR)
                when = f"{moment:%d/%m/%Y, %H:%M} (hora de Ecuador)"
                return cls(title, happened, action, urgency, when, alarm)
            case _:
                raise ValueError("Unexpected alarm event")
