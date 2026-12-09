"""Exercise the reel Pipeline's input boundaries with native MaaFramework."""
import time
import unittest
from threading import Event

import numpy as np
from maa.define import MaaControllerFeatureEnum
from maa.resource import Resource
from maa.tasker import Tasker

from test_diagnostic_pipeline import RESOURCES, TargetController


class ReelTarget(TargetController):
    def __init__(self, *, has_bite=True, lose_bite_on_release=False):
        super().__init__((1280, 720))
        self.has_bite = has_bite
        self.lose_bite_on_release = lose_bite_on_release
        self.events = []
        self.pressed = Event()
        self.blank = np.zeros((720, 1280, 3), dtype=np.uint8)
        self.bite = self.blank.copy()
        x, y = np.meshgrid(np.arange(1280) - 1104, np.arange(720) - 526)
        radius_squared = x**2 + y**2
        self.bite[(radius_squared >= 67**2) & (radius_squared <= 90**2)] = (65, 205, 250)

    def screencap(self):
        return self.bite if self.has_bite else self.blank

    def get_features(self):
        return MaaControllerFeatureEnum.UseMouseDownAndUpInsteadOfClick

    def touch_down(self, contact, x, y, pressure):
        self.events.append(("down", contact, x, y))
        self.pressed.set()
        return True

    def touch_up(self, contact):
        self.events.append(("up", contact))
        if self.lose_bite_on_release:
            self.has_bite = False
        return True


class FishingReelTest(unittest.TestCase):
    def start(self, target):
        resource = Resource()
        self.assertTrue(resource.post_bundle(RESOURCES).wait().succeeded)
        self.assertTrue(target.set_screenshot_target_short_side(720))
        self.assertTrue(target.post_connection().wait().succeeded)
        tasker = Tasker()
        self.assertTrue(tasker.bind(resource, target))
        job = tasker.post_task(
            "PetitFishingAutoReelGrassCarp",
            {
                "PetitFishingAutoReelGrassCarp": {"timeout": 200},
                "PetitFishingAfterReelPulse": {"timeout": 200},
                "PetitFishingWaitGrassCarpToast": {"timeout": 200},
            },
        )
        return (tasker, job)

    def assert_pulses(self, target, count):
        self.assertEqual(target.clicks, [])
        self.assertEqual(target.events, [("down", 0, 1104, 526), ("up", 0)] * count)

    def test_bite_timeout_sends_no_input(self):
        target = ReelTarget(has_bite=False)
        tasker, job = self.start(target)
        self.assertTrue(job.wait().failed)
        self.assert_pulses(target, 0)

    def test_persistent_bite_hits_press_limit(self):
        target = ReelTarget()
        tasker, job = self.start(target)
        self.assertTrue(job.wait().failed)
        self.assert_pulses(target, 5)

    def test_missing_bite_does_not_press_again(self):
        target = ReelTarget(lose_bite_on_release=True)
        tasker, job = self.start(target)
        self.assertTrue(job.wait().failed)
        self.assert_pulses(target, 1)

    def test_stop_during_press_releases_contact(self):
        target = ReelTarget()
        tasker, job = self.start(target)
        self.assertTrue(target.pressed.wait(timeout=5))
        started = time.monotonic()
        tasker.post_stop().wait()
        job.wait()
        self.assertLess(time.monotonic() - started, 2)
        self.assert_pulses(target, 1)


if __name__ == "__main__":
    unittest.main()
