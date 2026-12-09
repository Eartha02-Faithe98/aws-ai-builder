"""讓測試腳本自動讀取 repo 根目錄的 .env（不需安裝套件，Windows 也能用）。

已經存在的環境變數不會被覆蓋。正式部署（Render）不用這個檔，直接在平台設定環境變數。
"""
import os
from pathlib import Path

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


def load_dotenv(path: Path = ENV_FILE) -> bool:
    if not path.exists():
        return False
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.removeprefix("export ").split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))
    return True
