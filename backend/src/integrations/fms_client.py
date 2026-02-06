import requests
import logging

FMS_BASE_URL = "http://localhost:8056/api/v1/wms"

def send_task_to_fms(task: dict) -> dict:
    """
    Sends a task to FMS execute_task API
    """
    try:
        response = requests.post(
            f"{FMS_BASE_URL}/execute_task",
            json=task,
            timeout=3
        )
        response.raise_for_status()
        return response.json()

    except requests.exceptions.RequestException as e:
        logging.error(f"FMS API call failed: {e}")
        return {
            "status": "error",
            "message": "Failed to send task to FMS"
        }
