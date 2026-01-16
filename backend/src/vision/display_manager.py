"""
Display Manager Module

Handles OpenCV UI and user interaction.
"""

import cv2
import numpy as np


class DisplayManager:
    def __init__(self, window_name="Warehouse Barcode Scanner"):
        self.window_name = window_name
        self.window_created = False

    def create_window(self):
        cv2.namedWindow(self.window_name, cv2.WINDOW_NORMAL)
        self.window_created = True

    def show_frame(self, frame):
        if not self.window_created:
            self.create_window()
        cv2.imshow(self.window_name, frame)

    def add_status_overlay(self, frame, text, position=(10, 30)):
        overlay = frame.copy()
        cv2.rectangle(
            overlay,
            (position[0] - 5, position[1] - 25),
            (position[0] + 500, position[1] + 10),
            (0, 0, 0),
            -1,
        )
        cv2.addWeighted(overlay, 0.6, frame, 0.4, 0, frame)

        cv2.putText(
            frame, text, position,
            cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2
        )

        return frame

    def wait_for_key(self, delay=1):
        return cv2.waitKey(delay) & 0xFF

    def check_quit_key(self, key):
        return key in (ord("q"), ord("Q"))

    def destroy_window(self):
        if self.window_created:
            cv2.destroyAllWindows()
