"""
Camera Handler Module

Handles all camera-related operations: opening the camera, capturing frames,
and releasing resources.

Acts as the "sensor interface" of the system.
"""

import cv2


class CameraHandler:
    def __init__(self, camera_index=0):
        self.camera_index = camera_index
        self.capture = None
        self.is_open = False

    def open(self):
        try:
            self.capture = cv2.VideoCapture(self.camera_index)

            if not self.capture.isOpened():
                print(f"Error: Could not open camera {self.camera_index}")
                return False

            self.is_open = True
            print(f"Camera {self.camera_index} opened successfully")
            return True

        except Exception as e:
            print(f"Exception while opening camera: {e}")
            return False

    def read_frame(self):
        if not self.is_open or self.capture is None:
            return None

        ret, frame = self.capture.read()
        return frame if ret else None

    def get_frame_dimensions(self):
        if not self.is_open or self.capture is None:
            return None, None

        width = int(self.capture.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(self.capture.get(cv2.CAP_PROP_FRAME_HEIGHT))
        return width, height

    def set_resolution(self, width, height):
        if not self.is_open or self.capture is None:
            return False

        self.capture.set(cv2.CAP_PROP_FRAME_WIDTH, width)
        self.capture.set(cv2.CAP_PROP_FRAME_HEIGHT, height)
        return True

    def release(self):
        if self.capture is not None:
            self.capture.release()
            self.is_open = False
            print(f"Camera {self.camera_index} released")

    def __enter__(self):
        self.open()
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self.release()
        return False
