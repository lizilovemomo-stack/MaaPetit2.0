"""Replay user-owned recordings through fishing Pipelines. Requires FFmpeg."""
import argparse
import subprocess
from pathlib import Path

import numpy as np
from maa.controller import CustomController
from maa.define import MaaControllerFeatureEnum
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
        self.inputs = []
        super().__init__()

    def connect(self):
        return True

    def request_uuid(self):
        return 'grass-carp-recording'

    def get_features(self):
        return 0

    def advance_frame(self):
        frame = self.decoder.stdout.read(FRAME_SIZE)
        if len(frame) == FRAME_SIZE:
            self.index += 1
            self.last_frame = frame

    def screencap(self):
        # Advance by one sampled frame per capture so decoder stalls cannot skip the toast.
        self.advance_frame()
        return np.frombuffer(self.last_frame, np.uint8).reshape(HEIGHT, WIDTH, 3).copy()

    def unexpected_input(self, *args):
        self.inputs.append(args)
        return False

    start_app = stop_app = click = swipe = unexpected_input
    touch_down = touch_move = touch_up = unexpected_input
    click_key = input_text = key_down = key_up = unexpected_input

class ReelReplayController(ReplayController):
    def __init__(self, path):
        super().__init__(path)
        self.touches = []

    def get_features(self):
        return MaaControllerFeatureEnum.UseMouseDownAndUpInsteadOfClick

    def touch_down(self, contact, x, y, pressure):
        self.touches.append(("down", contact, x, y))
        return True

    def touch_up(self, contact):
        self.touches.append(("up", contact))
        # The recording keeps running during a 450 ms native long press.
        for _ in range(4):
            self.advance_frame()
        return True

def replay(path, auto_reel=False):
    ctrl = ReelReplayController(path) if auto_reel else ReplayController(path)
    try:
        res = Resource()
        assert res.post_bundle(RESOURCE_DIR).wait().succeeded, "could not load fishing resources"
        assert ctrl.set_screenshot_target_short_side(720)
        assert ctrl.post_connection().wait().succeeded
        tasker = Tasker()
        assert tasker.bind(res, ctrl) and tasker.inited
        entry = 'PetitFishingAutoReelGrassCarp' if auto_reel else 'PetitFishingObserveGrassCarp'
        job = tasker.post_task(entry).wait()
        assert job.succeeded, f"{Path(path).name}: fishing observation failed"
        assert not ctrl.inputs, f"{Path(path).name}: unexpected controller action"
        if auto_reel:
            pulses = len(ctrl.touches) // 2
            assert 1 <= pulses <= 5
            assert ctrl.touches == [("down", 0, 1104, 526), ("up", 0)] * pulses
            summary = f"{pulses} bounded reel pulses"
        else:
            summary = "zero inputs"
        print(f"{Path(path).name}: grass carp recognized near {ctrl.index / FPS:.1f}s, {summary}")
    finally:
        ctrl.decoder.stdout.close()
        ctrl.decoder.terminate()
        ctrl.decoder.wait()

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("recordings", nargs="+", type=Path)
    parser.add_argument("--auto-reel", action="store_true", help="simulate reel input against the recording")
    args = parser.parse_args()
    for recording in args.recordings:
        if not recording.is_file():
            parser.error(f"recording not found: {recording}")
        replay(str(recording), auto_reel=args.auto_reel)
