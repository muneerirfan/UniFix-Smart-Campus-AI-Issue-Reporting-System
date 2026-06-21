import unittest

from utils.ai_engine import classify_priority, classify_department


class AIPriorityTests(unittest.TestCase):
    def test_water_leak_in_room_is_high_priority(self):
        priority, reason = classify_priority("water leak in room")
        self.assertEqual(priority, "High")
        self.assertIn("High-risk indicators", reason)

    def test_department_tie_uses_priority_policy(self):
        # Contains equal signals for IT/KM and CLM.
        # Policy order should pick CLM over IT/KM.
        dept, confidence = classify_department("wifi not working in classroom")
        self.assertEqual(dept, "CLM")
        self.assertGreaterEqual(confidence, 0.1)


if __name__ == "__main__":
    unittest.main()
