"""
Main Entry Point – Warehouse Barcode Scanner System

This file orchestrates all system components:
- Camera acquisition
- Barcode detection
- Action processing
- Visual display

Run using:
    python3 -m src.main
"""

import time

from vision.camera_handler import CameraHandler
from vision.barcode_reader import BarcodeReader
from vision.display_manager import DisplayManager
from core.script_handler import ScriptHandler


class WarehouseBarcodeSystem:
    """
    Main application controller.
    """

    def __init__(self, camera_index=0, cooldown_seconds=3):
        print("Initializing Warehouse Barcode Scanner System")

        self.camera = CameraHandler(camera_index=camera_index)
        self.barcode_reader = BarcodeReader(use_preprocessing=True)
        self.script_handler = ScriptHandler(cooldown_seconds=cooldown_seconds)
        self.display = DisplayManager(window_name="Warehouse Barcode Scanner")

        self.running = False
        self.frame_count = 0
        self.start_time = None

    def start(self):
        """
        Starts the system and enters the main loop.
        """
        if not self.camera.open():
            print("Failed to open camera. Exiting.")
            return

        self.display.create_window()
        self.running = True                     # CRITICAL
        self.start_time = time.time()

        print("System started. Press 'q' to quit.")

        try:
            self.main_loop()
        except KeyboardInterrupt:
            print("\nInterrupted by user")
        finally:
            self.shutdown()

    def main_loop(self):
        """
        Continuous processing loop.
        """
        while self.running:
            frame = self.camera.read_frame()
            if frame is None:
                continue

            self.frame_count += 1

            detected_barcodes = self.barcode_reader.detect_barcodes(frame)

            for barcode in detected_barcodes:
                self.barcode_reader.draw_barcode_box(frame, barcode)
                self.script_handler.process_barcode(barcode)

            self.display.add_status_overlay(
                frame, "Scanning… (q = quit)"
            )

            self.display.show_frame(frame)

            key = self.display.wait_for_key(delay=1)
            if self.display.check_quit_key(key):
                self.running = False

    def shutdown(self):
        """
        Clean shutdown and statistics reporting.
        """
        print("\nShutting down system...")

        self.camera.release()
        self.display.destroy_window()

        elapsed = time.time() - self.start_time if self.start_time else 0
        fps = self.frame_count / elapsed if elapsed > 0 else 0

        print("\n=== SESSION STATISTICS ===")
        print(f"Frames processed: {self.frame_count}")
        print(f"Session time: {elapsed:.1f} seconds")
        print(f"Average FPS: {fps:.1f}")

        self.script_handler.print_statistics()

        print("System shutdown complete.")


def main():
    system = WarehouseBarcodeSystem(
        camera_index=0,
        cooldown_seconds=3
    )
    system.start()


if __name__ == "__main__":
    main()
