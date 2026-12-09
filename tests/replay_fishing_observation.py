"""Replay user-owned recordings through the read-only fishing Pipeline. Requires FFmpeg."""
import argparse
import subprocess
import time
from pathlib import Path

import numpy as np
from maa.controller import CustomController
from maa.resource import Resource
from maa.tasker import Tasker

WIDTH, HEIGHT, FPS = 1280, 720, 10
FRAME_SIZE = WIDTH * HEIGHT * 3
RESOURCE_DIR = Path(__file__).resolve().parents[1] / "maa-resources" / "resource"

class ReplayController(CustomController):
    def __init__(self, path):
        self.decoder = subprocess.Popen(
            ['ffmpeg', '-v', 'error', '-i', path, '-an', '-vf',
             f'fps={FPS},scale={WIDTH}:{HEIGHT}:flags=area',
             '-pix_fmt', 'bgr24', '-f', 'rawvideo', '-'],
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
        )
        self.index = -1
        self.last_frame = bytes(FRAME_SIZE)
        self.start = None
        self.inputs = []
        super().__init__()

    def connect(self):
        return True

    def request_uuid(self):
        return 'grass-carp-recording'

    def get_features(self):
        return 0

    def screencap(self):
        now = time.monotonic()
        if self.start is None:
            self.start = now
        target = int((now - self.start) * FPS)
        while self.index < target:
            frame = self.decoder.stdout.read(FRAME_SIZE)
            if len(frame) != FRAME_SIZE:
                break
            self.index += 1
            self.last_frame = frame
        return np.frombuffer(self.last_frame, np.uint8).reshape(HEIGHT, WIDTH, 3).copy()

    def unexpected_input(self, *args):
        self.inputs.append(args)
        return False

    start_app = stop_app = click = swipe = unexpected_input
    touch_down = touch_move = touch_up = unexpected_input
    click_key = input_text = key_down = key_up = unexpected_input

def replay(path):
    ctrl = ReplayController(path)
    try:
        res = Resource()
        assert res.post_bundle(RESOURCE_DIR).wait().succeeded, "could not load fishing resources"
        assert ctrl.set_screenshot_target_short_side(720)
        assert ctrl.post_connection().wait().succeeded
        tasker = Tasker()
        assert tasker.bind(res, ctrl) and tasker.inited
        job = tasker.post_task('PetitFishingObserveGrassCarp').wait()
        assert job.succeeded, f"{Path(path).name}: fishing observation failed"
        assert not ctrl.inputs, f"{Path(path).name}: observation attempted input"
        print(f"{Path(path).name}: grass carp recognized near {ctrl.index / FPS:.1f}s, zero inputs")
    finally:
        ctrl.decoder.stdout.close()
        ctrl.decoder.terminate()
        ctrl.decoder.wait()

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("recordings", nargs="+", type=Path)
    args = parser.parse_args()
    for recording in args.recordings:
        if not recording.is_file():
            parser.error(f"recording not found: {recording}")
        replay(str(recording))
