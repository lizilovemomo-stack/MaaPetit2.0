"""Run the packaged stages through native MaaFramework against a controlled frame source."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import numpy as np
from PIL import Image
from maa.controller import CustomController
from maa.resource import Resource
from maa.tasker import Tasker

ROOT = Path(__file__).resolve().parents[1]
PROJECT = ROOT / "maa-resources"
RESOURCES = PROJECT / "resource"
ENTRIES = {
    task["name"]: task["entry"]
    for task in json.loads((PROJECT / "interface.json").read_text())["task"]
}


class TargetController(CustomController):
    def __init__(self, size, marker_visible=True, accept_touch=True):
        self.width, self.height = size
        self.marker_visible = marker_visible
        self.accept_touch = accept_touch
        self.touched = False
        self.clicks = []
        self.marker_size = round(min(size) * 112 / 720)
        self.left = (self.width - self.marker_size) // 2
        self.top = (self.height - self.marker_size) // 2
        super().__init__()

    def connect(self):
        return True

    def request_uuid(self):
        return "petit-test-target"

    def get_features(self):
        return 0

    def screencap(self):
        frame = Image.new("RGB", (self.width, self.height), "#E9F1EF")
        if self.marker_visible:
            marker = "petit_touched.png" if self.touched else "petit_target.png"
            with Image.open(RESOURCES / "image/diagnostics" / marker) as image:
                frame.paste(image.resize((self.marker_size, self.marker_size)), (self.left, self.top))
        # Maa's Python interface expects BGR.
        return np.ascontiguousarray(np.asarray(frame)[:, :, ::-1])

    def click(self, x, y):
        self.clicks.append((x, y))
        inside_target = (
            0 <= x - self.left < self.marker_size
            and 0 <= y - self.top < self.marker_size
        )
        self.touched = self.accept_touch and inside_target
        return True

    def unsupported(self, *args):
        return False

    start_app = stop_app = swipe = unsupported
    touch_down = touch_move = touch_up = unsupported
    click_key = input_text = key_down = key_up = unsupported


class DiagnosticPipelineTest(unittest.TestCase):
    def create_tasker(self, target):
        resource = Resource()
        self.assertTrue(resource.post_bundle(RESOURCES).wait().succeeded)
        self.assertTrue(target.set_screenshot_target_short_side(720))
        self.assertTrue(target.post_connection().wait().succeeded)
        tasker = Tasker()
        self.assertTrue(tasker.bind(resource, target))
        self.assertTrue(tasker.inited)
        return tasker

    def run_diagnostic(self, name, target):
        tasker = self.create_tasker(target)
        return tasker.post_task(ENTRIES[name]).wait().succeeded

    def test_capture_writes_png_without_touching(self):
        with TemporaryDirectory() as logs:
            self.assertTrue(Tasker.set_log_dir(logs))
            target = TargetController((1280, 720))
            self.assertTrue(self.run_diagnostic("screen_check", target))
            self.assertEqual(target.clicks, [])
            images = list((Path(logs) / "screencap").glob("*.png"))
            self.assertEqual(len(images), 1)
            with Image.open(images[0]) as screenshot:
                self.assertEqual(screenshot.size, (1280, 720))
            Tasker.set_log_dir("")

    def test_combined_diagnostics_work_in_both_orders(self):
        for order in [("screen_check", "touch_check"), ("touch_check", "screen_check")]:
            with self.subTest(order=order), TemporaryDirectory() as logs:
                self.assertTrue(Tasker.set_log_dir(logs))
                self.addCleanup(Tasker.set_log_dir, "")
                target = TargetController((1280, 720))
                tasker = self.create_tasker(target)
                for name in order:
                    self.assertTrue(tasker.post_task(ENTRIES[name]).wait().succeeded, name)
                self.assertTrue(target.touched)
                self.assertEqual(len(target.clicks), 1)

                images = list((Path(logs) / "screencap").glob("*.png"))
                self.assertEqual(len(images), 1)
                marker = "petit_touched.png" if order[0] == "touch_check" else "petit_target.png"
                box = (
                    target.left,
                    target.top,
                    target.left + target.marker_size,
                    target.top + target.marker_size,
                )
                with (
                    Image.open(images[0]) as screenshot,
                    Image.open(RESOURCES / "image/diagnostics" / marker) as expected,
                ):
                    np.testing.assert_array_equal(
                        np.asarray(screenshot.convert("RGB").crop(box)),
                        np.asarray(expected.convert("RGB")),
                    )
                Tasker.set_log_dir("")

    def test_touch_confirmed_at_both_aspect_ratios(self):
        for size in [(1280, 720), (2400, 1080)]:
            with self.subTest(size=size):
                target = TargetController(size)
                self.assertTrue(self.run_diagnostic("touch_check", target))
                self.assertTrue(target.touched)
                self.assertEqual(len(target.clicks), 1)

    def test_missing_marker_causes_no_touch(self):
        target = TargetController((1280, 720), marker_visible=False)
        self.assertFalse(self.run_diagnostic("touch_check", target))
        self.assertEqual(target.clicks, [])

    def test_unconfirmed_touch_fails_without_repeating(self):
        target = TargetController((1280, 720), accept_touch=False)
        self.assertFalse(self.run_diagnostic("touch_check", target))
        self.assertEqual(len(target.clicks), 1)

    def test_android_marker_resources_match_pipeline_templates(self):
        for name in ("petit_target.png", "petit_touched.png"):
            expected = RESOURCES / "image/diagnostics" / name
            displayed = ROOT / "app/src/main/res/drawable-nodpi" / name
            self.assertEqual(expected.read_bytes(), displayed.read_bytes())


if __name__ == "__main__":
    unittest.main()
