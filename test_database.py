from pathlib import Path
from tempfile import TemporaryDirectory

from warera_assistant.database import Database


def test_watchlist_and_change_history() -> None:
    with TemporaryDirectory() as temp:
        db = Database(Path(temp) / "test.sqlite3")
        db.initialize()
        assert db.add_watch("guild-1", "player-1", "user-1") is True
        assert db.add_watch("guild-1", "player-1", "user-2") is False
        assert db.count_watches("guild-1") == 1

        # The first observation establishes the baseline and should not alert.
        assert db.record_observation("player-1", "Sample", {"level": 4, "country": "A"}) == []
        changes = db.record_observation("player-1", "Sample", {"level": 5, "country": "A"})
        assert len(changes) == 1
        assert changes[0].field == "level"
        assert changes[0].old_value == "4"
        assert changes[0].new_value == "5"

        listed = db.list_changes(guild_id="guild-1")
        assert len(listed) == 1
        assert listed[0].player_id == "player-1"


def test_alert_channel_upsert() -> None:
    with TemporaryDirectory() as temp:
        db = Database(Path(temp) / "test.sqlite3")
        db.initialize()
        db.set_alert_channel("guild-1", "channel-1")
        db.set_alert_channel("guild-1", "channel-2")
        assert db.get_alert_channel("guild-1") == "channel-2"
