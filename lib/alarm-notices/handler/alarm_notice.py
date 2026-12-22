from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

_ECUADOR = timezone(timedelta(hours=-5))


@dataclass(frozen=True)
class AlarmNotice:
    title: str
    happened: str
    action: str
    urgency: str
    log_group: str
    moment: datetime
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
                happened, action, urgency, log_group = (
                    detail.partition(": ")[2] for detail in details
                )
                moment = datetime.fromisoformat(timestamp).astimezone(_ECUADOR)
                return cls(title, happened, action, urgency, log_group, moment, alarm)
            case _:
                raise ValueError("Unexpected alarm event")

    @property
    def local_time(self) -> str:
        return f"{self.moment:%d/%m/%Y, %H:%M}"
