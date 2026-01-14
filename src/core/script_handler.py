"""
Script Handler Module

Processes barcode data and decides actions.
"""

import time
import json
import os
from datetime import datetime

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CONFIG_PATH = os.path.join(BASE_DIR, "barcode_config.json")


class ScriptHandler:
    def __init__(self, cooldown_seconds=3, config_file=CONFIG_PATH):
        self.cooldown_seconds = cooldown_seconds
        self.config_file = config_file

        self.last_processed = {}
        self.total_scans = 0
        self.unique_barcodes = set()
        self.actions_triggered = {}

        self.config = self.load_config()

    def load_config(self):
        default_config = {
            "rules": [
                {"pattern": "WH", "pattern_type": "prefix", "action": "warehouse_location"},
                {"pattern": "ITEM", "pattern_type": "prefix", "action": "inventory_update"},
                {"pattern": "SHIP", "pattern_type": "prefix", "action": "shipping_process"},
            ],
            "default_action": "log_only"
        }

        if os.path.exists(self.config_file):
            with open(self.config_file, "r") as f:
                return json.load(f)

        with open(self.config_file, "w") as f:
            json.dump(default_config, f, indent=4)

        return default_config

    def should_process(self, barcode_data):
        now = time.time()
        last = self.last_processed.get(barcode_data, 0)

        if now - last < self.cooldown_seconds:
            return False

        self.last_processed[barcode_data] = now
        return True

    def determine_action(self, barcode_data):
        for rule in self.config["rules"]:
            if barcode_data.startswith(rule["pattern"]):
                return rule["action"]

        return self.config["default_action"]

    def process_barcode(self, barcode_info):
        data = barcode_info["data"]

        if not self.should_process(data):
            return {"processed": False, "reason": "cooldown"}

        self.total_scans += 1
        self.unique_barcodes.add(data)

        action = self.determine_action(data)
        self.actions_triggered[action] = self.actions_triggered.get(action, 0) + 1

        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        print(f"[{timestamp}] {data} → {action}")

        return {"processed": True, "action": action}

    def print_statistics(self):
        print("\n=== SESSION STATISTICS ===")
        print(f"Total scans: {self.total_scans}")
        print(f"Unique barcodes: {len(self.unique_barcodes)}")
        print(f"Actions: {self.actions_triggered}")
