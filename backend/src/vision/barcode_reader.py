"""
Barcode Reader Module

Detects and decodes barcodes from image frames.
"""

import cv2
import numpy as np
from pyzbar.pyzbar import decode


class BarcodeReader:
    def __init__(self, use_preprocessing=True):
        self.use_preprocessing = use_preprocessing
        self.detection_count = 0

    def preprocess_frame(self, frame):
        return cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

    def detect_barcodes(self, frame):
        processed = self.preprocess_frame(frame) if self.use_preprocessing else frame
        raw_barcodes = decode(processed)

        detected = []

        for barcode in raw_barcodes:
            data = barcode.data.decode("utf-8")
            rect = barcode.rect

            detected.append({
                "data": data,
                "type": barcode.type,
                "rect": (rect.left, rect.top, rect.width, rect.height),
                "polygon": [(p.x, p.y) for p in barcode.polygon],
            })

            self.detection_count += 1

        return detected

    def draw_barcode_box(self, frame, barcode_info):
        pts = np.array(barcode_info["polygon"], dtype=np.int32)
        cv2.polylines(frame, [pts], True, (0, 255, 0), 3)

        x, y, w, h = barcode_info["rect"]
        cv2.rectangle(frame, (x, y - 40), (x + 350, y), (0, 255, 0), -1)

        text = f"{barcode_info['type']}: {barcode_info['data']}"
        cv2.putText(
            frame, text, (x + 5, y - 15),
            cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 0), 2
        )

        return frame

    def get_statistics(self):
        return {"total_detections": self.detection_count}
